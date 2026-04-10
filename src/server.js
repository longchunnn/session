const express = require('express');
const session = require('express-session');
const expressLayouts = require('express-ejs-layouts');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '../views'));
app.use(expressLayouts);
app.set('layout', 'layout');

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
    return res.redirect('/login');
  }

  return next();
}

function requireAdmin(req, res, next) {
  if (req.session.role !== 'admin') {
    return res.status(403).send('<h1>Lỗi 403</h1><p>Bạn không có quyền quản trị.</p><a href="/">Quay lại</a>');
  }

  return next();
}

app.use((req, res, next) => {
  res.locals.theme = getThemeFromCookie(req);
  res.locals.username = req.session.username || null;
  res.locals.role = req.session.role || null;
  next();
});

// Trang chủ /
app.get('/', (req, res) => {
  res.render('index');
});

// Chọn theme bằng cookie: /set-theme/:theme
app.get('/set-theme/:theme', (req, res) => {
  const { theme } = req.params;
  if (theme !== 'light' && theme !== 'dark') {
    return res.status(400).send('Theme không hợp lệ.');
  }

  res.cookie(THEME_COOKIE_NAME, theme, {
    maxAge: THEME_COOKIE_AGE_MS,
    httpOnly: false,
    sameSite: 'lax',
  });

  return res.redirect('/');
});

// GET /login (mô tả API đăng nhập)
app.get('/login', (req, res) => {
  if (req.session.username) return res.redirect('/profile');
  res.render('login', { error: null });
});

// POST /login: lưu username + loginTime vào session
app.post('/login', (req, res) => {
  const username = (req.body.username || '').trim();

  if (!username) {
    return res.render('login', { error: 'Vui lòng nhập tên đăng nhập!' });
  }

  req.session.username = username;
  req.session.loginTime = new Date().toISOString();
  req.session.profileViews = 0;
  req.session.role = username.toLowerCase() === 'admin' ? 'admin' : 'user';

  if (!req.session.cart) {
    req.session.cart = [];
  }

  return res.redirect('/');
});

// Trang cá nhân /profile
app.get('/profile', requireLogin, (req, res) => {
  req.session.profileViews = (req.session.profileViews || 0) + 1;

  res.render('profile', {
    loginTime: req.session.loginTime,
    profileVisitCount: req.session.profileViews,
  });
});

// Đăng xuất /logout
app.get('/logout', (req, res) => {
  req.session.destroy((err) => {
    res.clearCookie('connect.sid');
    return res.redirect('/login');
  });
});

// Xem sản phẩm
app.get('/products', (req, res) => {
  res.render('products', {
    count: products.length,
    products,
  });
});

// Thêm vào giỏ hàng
app.post('/cart/add', requireLogin, (req, res) => {
  const productId = Number(req.body.productId);
  const quantity = Number(req.body.quantity || 1);

  if (!Number.isInteger(productId) || !Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).send('Đầu vào không hợp lệ.');
  }

  const product = products.find((p) => p.id === productId);
  if (!product) return res.status(404).send('Không tìm thấy!');

  req.session.cart = req.session.cart || [];
  const existing = req.session.cart.find((item) => item.productId === productId);

  if (existing) {
    existing.quantity += quantity;
  } else {
    req.session.cart.push({ productId, quantity });
  }

  res.redirect('/cart');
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

  res.render('cart', {
    items,
    total,
  });
});

// Trang quản trị (chỉ admin)
app.get('/admin', requireLogin, requireAdmin, (req, res) => {
  res.render('admin', {
    stats: {
      totalProducts: products.length,
      totalStock: products.reduce((sum, p) => sum + p.stock, 0),
      estimatedInventoryValue: products.reduce((sum, p) => sum + p.stock * p.price, 0),
    },
    products
  });
});

app.use((req, res) => {
  res.status(404).send('<h1>Lỗi 404 - Không tìm thấy trang</h1><a href="/">Về Trang Chủ</a>');
});

app.listen(PORT, () => {
  console.log(`Mini Shop API đang chạy tại http://localhost:${PORT}`);
});
