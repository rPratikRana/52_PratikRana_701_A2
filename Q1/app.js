const express = require("express");
const bodyParser = require("body-parser");
const multer = require("multer");
const { body, validationResult } = require("express-validator");
const fs = require("fs");
const path = require("path");

const app = express();
app.set("view engine", "ejs");
app.use(express.static("public"));
app.use(bodyParser.urlencoded({ extended: true }));

// Storage config for multer
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "public/uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + "-" + file.originalname);
  },
});
const upload = multer({ storage: storage });

// In-memory "database" just for demo
let registeredUsers = [];

// GET form page
app.get("/", (req, res) => {
  res.render("form", { errors: [], old: {} });
});

// POST registration
app.post(
  "/register",
  upload.fields([{ name: "profilePic", maxCount: 1 }, { name: "otherPics" }]),
  [
    body("username").notEmpty().withMessage("Username is required"),
    body("email").isEmail().withMessage("Valid email is required"),
    body("password").isLength({ min: 5 }).withMessage("Password must be at least 5 chars"),
    body("confirmPassword").custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error("Passwords do not match");
      }
      return true;
    }),
    body("gender").custom(value => {
      if (!value) throw new Error("Gender is required");
      return true;
    }),
    body("hobbies").custom(value => {
      if (!value) throw new Error("Select at least one hobby");
      return true;
    }),
  ],
  (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log("Validation failed:", errors.array());  // Debug
      return res.render("form", { errors: errors.array(), old: req.body });
    }

    const hobbies = Array.isArray(req.body.hobbies)
      ? req.body.hobbies
      : [req.body.hobbies];

    const userData = {
      username: req.body.username,
      email: req.body.email,
      gender: req.body.gender,
      hobbies,
      profilePic: req.files["profilePic"] ? req.files["profilePic"][0].filename : "",
      otherPics: req.files["otherPics"] ? req.files["otherPics"].map(f => f.filename) : [],
    };

    registeredUsers.push(userData);

    const filePath = path.join(__dirname, "public", "uploads", `${userData.username}.txt`);
    const fileContent = `User Registration Data\n\nUsername: ${userData.username}\nEmail: ${userData.email}\nGender: ${userData.gender}\nHobbies: ${userData.hobbies.join(", ")}\nProfile Pic: ${userData.profilePic}\nOther Pics: ${userData.otherPics.join(", ")}`;
    fs.writeFileSync(filePath, fileContent);

    console.log("Redirecting to view page:", `/view/${userData.username}`);
    res.redirect(`/view/${userData.username}`);
  }
);


// View user data
app.get("/view/:username", (req, res) => {
  const user = registeredUsers.find((u) => u.username === req.params.username);
  if (!user) return res.send("User not found");
  res.render("view", { data: user });
});

// Route for download
app.get("/download/:username", (req, res) => {
  const filePath = path.join(
    __dirname,
    "public",
    "uploads",
    `${req.params.username}.txt`
  );
  res.download(filePath);
});

app.listen(3000, () => console.log("Server running at http://localhost:3000"));
