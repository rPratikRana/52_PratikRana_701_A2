import mongoose from "mongoose";

const LeaveSchema = new mongoose.Schema(
  {
    empId: { type: String, required: true },
    date: { type: Date, required: true },
    reason: { type: String, required: true },
    granted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model("Leave", LeaveSchema);
