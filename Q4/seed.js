// seed.js
import mongoose from "mongoose";
import dotenv from "dotenv";
import bcrypt from "bcrypt";
import Employee from "./models/Employee.js"; // <-- adjust path if different

dotenv.config();

async function seed() {
  try {
    // connect to db
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ MongoDB Connected");

    // clear existing data (optional)
    await Employee.deleteMany();

    // generate password hash
    const plainPassword = "Password@123"; // default password
    const passwordHash = await bcrypt.hash(plainPassword, 10);

    // insert sample employee
    const emp = await Employee.create({
      empId: "EMP0001",
      name: "John Doe",
      email: "john@example.com",
      passwordHash,
      baseSalary: 30000,
      hraPercent: 20,
      daPercent: 10
    });

    console.log("✅ Seeded Employee:", {
      ...emp.toObject(),
      plainPassword // show plain password for login test
    });
  } catch (err) {
    console.error("❌ Error seeding:", err);
  } finally {
    await mongoose.disconnect();
    console.log("🔌 MongoDB Disconnected");
  }
}

seed();
