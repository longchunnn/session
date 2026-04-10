const express = require('express');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 3000;

const THEME_COOKIE_NAME = 'theme';
const THEME_COOKIE_AGE_MS = 10 * 60 * 1000; // 10 phút

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'mini-shop-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000, // 1 ngày
      httpOnly: true,
    },
  })
);

// Dữ liệu mẫu cho Mini Shop
const products = [
  { id: 1, name: 'Áo thun', price: 120000, stock: 25 },
  { id: 2, name: 'Quần jeans', price: 320000, stock: 12 },
  { id: 3, name: 'Giày sneaker', price: 650000, stock: 8 },
  { id: 4, name: 'Mũ lưỡi trai', price: 90000, stock: 16 },
];

function getThemeFromCookie(req) {
  const rawCookie = req.headers.cookie || '';
  const chunks = rawCookie.split(';').map((item) => item.trim());
  const found = chunks.find((item) => item.startsWith(`${THEME_COOKIE_NAME}=`));
  if (!found) return 'light';

  const value = decodeURIComponent(found.split('=')[1] || 'light');
  return value === 'dark' ? 'dark' : 'light';
}

function requireLogin(req, res, next) {
  if (!req.session.username) {
    return res.status(401).json({
      error: 'Bạn chưa đăng nhập. Vui lòng đăng nhập tại /login',
      redirectTo: '/login',
    });
  }

  return next();
}

function requireAdmin(req, res, next) {
  if (req.session.role !== 'admin') {
    return res.status(403).json({
      error: 'Bạn không có quyền quản trị.',
    });
  }

  return next();
}

// Trang chủ /
app.get('/', (req, res) => {
  const theme = getThemeFromCookie(req);
  const username = req.session.username;

  return res.json({
    title: 'Mini Profile App',
    theme,
    message: username ? `Xin chào, ${username}` : 'Bạn chưa đăng nhập',
    actions: {
      setTheme: '/set-theme/light hoặc /set-theme/dark',
      login: 'GET /login hoặc POST /login',
      products: 'GET /products',
    },
  });
});

// Chọn theme bằng cookie: /set-theme/:theme
app.get('/set-theme/:theme', (req, res) => {
  const { theme } = req.params;
  if (theme !== 'light' && theme !== 'dark') {
    return res.status(400).json({
      error: 'Theme không hợp lệ. Chỉ chấp nhận light hoặc dark.',
      acceptedThemes: ['light', 'dark'],
    });
  }

  res.cookie(THEME_COOKIE_NAME, theme, {
    maxAge: THEME_COOKIE_AGE_MS,
    httpOnly: false,
    sameSite: 'lax',
  });

  return res.json({
    message: `Đã lưu theme: ${theme}`,
    expiresIn: '10 phút',
    next: 'Quay lại / để xem thay đổi theo theme đã lưu',
  });
});

// GET /login (mô tả API đăng nhập)
app.get('/login', (req, res) => {
  return res.json({
    message: 'Gửi POST /login với username để đăng nhập.',
    exampleBody: {
      username: 'alice',
    },
  });
});

// POST /login: lưu username + loginTime vào session
app.post('/login', (req, res) => {
  const username = (req.body.username || '').trim();

  if (!username) {
    return res.status(400).json({
      error: 'Thiếu username.',
    });
  }

  req.session.username = username;
  req.session.loginTime = new Date().toISOString();
  req.session.profileViews = 0;
  req.session.role = username.toLowerCase() === 'admin' ? 'admin' : 'user';

  if (!req.session.cart) {
    req.session.cart = [];
  }

  return res.json({
    message: `Đăng nhập thành công với username: ${username}`,
    role: req.session.role,
    loginTime: req.session.loginTime,
  });
});

// Trang cá nhân /profile
app.get('/profile', requireLogin, (req, res) => {
  req.session.profileViews = (req.session.profileViews || 0) + 1;

  return res.json({
    username: req.session.username,
    loginTime: req.session.loginTime,
    profileVisitCount: req.session.profileViews,
    note: 'Mỗi lần tải lại /profile, bộ đếm tăng lên 1',
  });
});

// Đăng xuất /logout
app.get('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        error: 'Không thể logout lúc này.',
      });
    }

    res.clearCookie('connect.sid');
    return res.json({
      message: 'Đăng xuất thành công.',
      note: 'Sau khi logout, truy cập /profile sẽ bị chặn và trả về 401 + /login',
    });
  });
});

// ===== Mini Shop API (Backend) =====

// Xem sản phẩm
app.get('/products', (req, res) => {
  return res.json({
    count: products.length,
    products,
  });
});

// Thêm vào giỏ hàng
app.post('/cart/add', requireLogin, (req, res) => {
  const productId = Number(req.body.productId);
  const quantity = Number(req.body.quantity || 1);

  if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({
      error: 'productId và quantity phải là số nguyên dương.',
    });
  }

  const product = products.find((p) => p.id === productId);
  if (!product) {
    return res.status(404).json({
      error: 'Không tìm thấy sản phẩm.',
    });
  }

  req.session.cart = req.session.cart || [];
  const existing = req.session.cart.find((item) => item.productId === productId);

  if (existing) {
    existing.quantity += quantity;
  } else {
    req.session.cart.push({ productId, quantity });
  }

  return res.json({
    message: 'Đã thêm vào giỏ hàng.',
    cart: req.session.cart,
  });
});

// Xem giỏ hàng
app.get('/cart', requireLogin, (req, res) => {
  const cart = req.session.cart || [];

  const items = cart.map((item) => {
    const product = products.find((p) => p.id === item.productId);
    const unitPrice = product ? product.price : 0;
    const subtotal = unitPrice * item.quantity;

    return {
      productId: item.productId,
      name: product ? product.name : 'Sản phẩm đã bị xóa',
      quantity: item.quantity,
      unitPrice,
      subtotal,
    };
  });

  const total = items.reduce((sum, item) => sum + item.subtotal, 0);

  return res.json({
    username: req.session.username,
    items,
    total,
  });
});

// Trang quản trị (chỉ admin)
app.get('/admin', requireLogin, requireAdmin, (req, res) => {
  return res.json({
    message: 'Chào mừng đến trang quản trị Mini Shop',
    stats: {
      totalProducts: products.length,
      totalStock: products.reduce((sum, p) => sum + p.stock, 0),
      estimatedInventoryValue: products.reduce((sum, p) => sum + p.stock * p.price, 0),
    },
  });
});

app.use((req, res) => {
  return res.status(404).json({
    error: 'Route không tồn tại.',
  });
});

app.listen(PORT, () => {
  console.log(`Mini Shop API đang chạy tại http://localhost:${PORT}`);
});
