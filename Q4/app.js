import express from "express";
import session from "express-session";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import nodemailer from "nodemailer";
import expressLayouts from "express-ejs-layouts";
import Employee from "./models/Employee.js";
import { genEmpId, genPlainPassword, hashPassword } from "./lib/utils.js";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import Leave from "./models/Leave.js";

dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const JWT_SECRET = process.env.JWT_SECRET || 'dev-jwt-secret';

// connect MongoDB
await mongoose.connect(process.env.MONGO_URI);

// Express app
const app = express();
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(expressLayouts);
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(cors());
app.use(express.json());

// session
app.use(
  session({
    secret: process.env.SESSION_SECRET || "secret",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 60 }, // 1 hr
  })
);

app.set("layout", "layouts/layout"); // default layout file

// demo admin login
const ADMIN = { username: "admin", password: "admin123" };
const requireAdmin = (req, res, next) =>
  req.session.admin ? next() : res.redirect("/login");

// mailer
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT || "587"),
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

// routes
app.get("/", (req, res) => res.redirect("/employees"));

// login/logout
app.get("/login", (req, res) => res.render("auth/login", { error: null }));
app.post("/login", (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN.username && password === ADMIN.password) {
    req.session.admin = true;
    return res.redirect("/employees");
  }
  res.render("auth/login", { error: "Invalid credentials" });
});
app.post("/logout", (req, res) =>
  req.session.destroy(() => res.redirect("/login"))
);

// employees list
app.get("/employees", requireAdmin, async (req, res) => {
  const list = await Employee.find().sort({ createdAt: -1 }).lean();
  res.render("employees/index", { list });
});

// new employee form
app.get("/employees/new", requireAdmin, (req, res) =>
  res.render("employees/new", { error: null })
);

// create employee
app.post("/employees/new", requireAdmin, async (req, res) => {
  try {
    const empId = await genEmpId(Employee);
    const plainPassword = genPlainPassword();
    const hashedPassword = await hashPassword(plainPassword);

    const { name, email, baseSalary, hraPercent, daPercent } = req.body;

    const employee = new Employee({
      empId,
      name,
      email,
      baseSalary,
      hraPercent,
      daPercent,
      passwordHash: hashedPassword,
    });

    await employee.save();

    // send email to employee with credentials
    // await transporter.sendMail({
    //   from: process.env.SMTP_USER,
    //   to: email,
    //   subject: "Welcome to ERP System",
    //   text: `Hello ${name},\n\nYour Employee ID: ${empId}\nPassword: ${plainPassword}\n\nPlease login securely.`,
    // });

    console.log("inserted");

    res.redirect("/employees");
  } catch (err) {
    console.error(err);
    res.render("employees/new", { error: "Failed to create employee" });
  }
});

// edit form
app.get("/employees/edit/:id", requireAdmin, async (req, res) => {
  const emp = await Employee.findById(req.params.id).lean();
  if (!emp) return res.redirect("/employees");
  res.render("employees/edit", { emp, error: null });
});

// update employee
app.post("/employees/edit/:id", requireAdmin, async (req, res) => {
  try {
    await Employee.findByIdAndUpdate(req.params.id, {
      name: req.body.name,
      email: req.body.email,
      baseSalary: req.body.baseSalary,
      hraPercent: req.body.hraPercent,
      daPercent: req.body.daPercent,
    });
    res.redirect("/employees");
  } catch (err) {
    console.error(err);
    res.render("employees/edit", { emp: req.body, error: "Update failed" });
  }
});

// delete employee
app.post("/employees/:id/delete", requireAdmin, async (req, res) => {
  await Employee.findByIdAndDelete(req.params.id);
  res.redirect("/employees");
});




// --- auth middleware ---
const auth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// --- routes ---

// Login (empId + password)
app.post('/api/auth/login', async (req, res) => {
  const { empId, password } = req.body;
  if (!empId || !password) return res.status(400).json({ error: 'empId and password required' });

  const emp = await Employee.findOne({ empId });
  if (!emp) return res.status(401).json({ error: 'Invalid credentials' });

  const ok = await bcrypt.compare(password, emp.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

  const token = jwt.sign({ empId: emp.empId, id: emp._id }, JWT_SECRET, { expiresIn: '1d' });
  res.json({ token });
});

// Profile
app.get('/api/me', auth, async (req, res) => {
  const emp = await Employee.findOne({ empId: req.user.empId }).lean();
  if (!emp) return res.status(404).json({ error: 'Not found' });
  delete emp.passwordHash;
  emp.computedSalary = emp.baseSalary + (emp.baseSalary * emp.hraPercent / 100) + (emp.baseSalary * emp.daPercent / 100);
  res.json(emp);
});

// Leaves - add
app.post('/api/leaves', auth, async (req, res) => {
  const { date, reason } = req.body;
  if (!date || !reason) return res.status(400).json({ error: 'date and reason required' });
  const leave = await Leave.create({ empId: req.user.empId, date, reason });
  res.json(leave);
});

// Leaves - list (for employee)
app.get('/api/leaves', auth, async (req, res) => {
  const list = await Leave.find({ empId: req.user.empId }).sort({ createdAt: -1 }).lean();
  res.json(list);
});

// Optional: change password
app.post('/api/change-password', auth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return res.status(400).json({ error: 'current and new password required' });
  const emp = await Employee.findOne({ empId: req.user.empId });
  const ok = await bcrypt.compare(currentPassword, emp.passwordHash);
  if (!ok) return res.status(401).json({ error: 'Current password incorrect' });
  emp.passwordHash = await bcrypt.hash(newPassword, 10);
  await emp.save();
  res.json({ success: true });
});

// server
app.listen(3004, () =>
  console.log("✅ Q4 Admin running at http://localhost:3004")
);
