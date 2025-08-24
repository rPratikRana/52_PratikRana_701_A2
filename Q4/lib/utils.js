import bcrypt from "bcrypt";

export const genEmpId = async (Model) => {
  // get last created employee
  const last = await Model.findOne().sort({ createdAt: -1 }).lean();
  let n = 1;

  if (last && last.empId) {
    const m = last.empId.match(/EMP(\d+)/);
    if (m) n = parseInt(m[1], 10) + 1;
  }

  return `EMP${String(n).padStart(4, "0")}`;
};

export const genPlainPassword = (len = 10) => {
  const chars =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$";
  return Array.from({ length: len }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join("");
};

export const hashPassword = (plain) => bcrypt.hash(plain, 10);
