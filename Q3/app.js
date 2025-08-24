import express from "express";
import session from "express-session";
import { RedisStore } from "connect-redis";
import Redis from "ioredis";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcrypt";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Redis client (ioredis)
const redis = new Redis({
  host: "127.0.0.1",
  port: 6379,
});

// Session store
const store = new RedisStore({
  client: redis,
  prefix: "sess:",
});

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.urlencoded({ extended: true }));

// Session middleware
app.use(
  session({
    store,
    secret: "dev-secret",
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 1000 * 60 * 30 }, // 30 mins
  })
);

// Dummy users
const users = [
  { id: 1, username: "admin", passwordHash: await bcrypt.hash("admin123", 10) },
];

// Middleware: require authentication
const requireAuth = (req, res, next) => {
  if (req.session.userId) return next();
  res.redirect("/login");
};

// Routes
app.get("/", (req, res) => res.redirect("/dashboard"));

app.get("/login", (req, res) => res.render("login", { error: null }));

app.post("/login", async (req, res) => {
  const { username, password } = req.body;
  const user = users.find((u) => u.username === username);

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.render("login", { error: "Invalid credentials" });
  }

  req.session.userId = user.id;
  res.redirect("/dashboard");
});

app.get("/dashboard", requireAuth, (req, res) => {
  res.render("dashboard", {
    user: users.find((u) => u.id === req.session.userId),
  });
});

app.post("/logout", (req, res) =>
  req.session.destroy(() => res.redirect("/login"))
);

app.listen(3003, () =>
  console.log("Q3 (Redis Session Login) running at http://localhost:3003")
);
