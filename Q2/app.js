import express from 'express';
import session from 'express-session';
import FileStoreFactory from 'session-file-store';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcrypt';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


const FileStore = FileStoreFactory(session);
const app = express();
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));


app.use(session({
store: new FileStore({ path: path.join(__dirname, '.sessions') }),
secret: 'dev-secret',
resave: false,
saveUninitialized: false,
cookie: { maxAge: 1000 * 60 * 30 }
}));


// Fake user store (in-memory)
const users = [
{ id: 1, username: 'admin', passwordHash: await bcrypt.hash('admin123', 10) }
];


const requireAuth = (req, res, next) => {
if (req.session.userId) return next();
res.redirect('/login');
};


app.get('/', (req, res) => res.redirect('/dashboard'));
app.get('/login', (req, res) => res.render('login', { error: null }));


app.post('/login', async (req, res) => {
const { username, password } = req.body;
const user = users.find(u => u.username === username);
if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
return res.render('login', { error: 'Invalid credentials' });
}
req.session.userId = user.id;
res.cookie("username", req.body.username); // visible in browser
res.redirect('/dashboard');
});


app.get('/dashboard', requireAuth, (req, res) => {
res.render('dashboard', { user: users.find(u => u.id === req.session.userId) });
});


app.post('/logout', (req, res) => {
req.session.destroy(() => res.redirect('/login'));
});


app.listen(3002, () => console.log('Q2 running at http://localhost:3002'));