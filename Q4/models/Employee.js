import mongoose from 'mongoose';


const EmployeeSchema = new mongoose.Schema({
empId: { type: String, unique: true },
name: { type: String, required: true },
email: { type: String, required: true, unique: true },
passwordHash: { type: String, required: true },
baseSalary: { type: Number, required: true },
hraPercent: { type: Number, default: 20 },
daPercent: { type: Number, default: 10 }
}, { timestamps: true });


EmployeeSchema.virtual('computedSalary').get(function () {
const hra = (this.baseSalary * this.hraPercent) / 100;
const da = (this.baseSalary * this.daPercent) / 100;
return this.baseSalary + hra + da;
});



export default mongoose.model('Employee', EmployeeSchema);