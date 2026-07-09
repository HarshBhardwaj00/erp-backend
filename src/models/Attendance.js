import mongoose from 'mongoose';

const attendanceSchema = new mongoose.Schema({
  liveClassId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LiveClass',
    required: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: true,
    index: true
  },
  academicSessionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'AcademicSession',
    index: true
  },
  joinedAt: {
    type: Date,
    default: Date.now
  },
  leftAt: Date,
  durationMinutes: {
    type: Number,
    default: 0
  },
  status: {
    type: String,
    enum: ['present', 'absent'],
    default: 'present'
  }
}, {
  timestamps: true
});

// Avoid duplicate attendance for same live class by student
attendanceSchema.index({ liveClassId: 1, studentId: 1 }, { unique: true });

// Compound index for quick attendance monitoring per student per year
attendanceSchema.index({ studentId: 1, academicSessionId: 1 });

const Attendance = mongoose.model('Attendance', attendanceSchema);

export default Attendance;