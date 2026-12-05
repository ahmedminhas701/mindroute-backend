const express = require('express');
const router = express.Router();

const { protect } = require('../middleware/auth');
const Course = require('../models/Course');
const EntryTest = require('../models/EntryTest');
const TeacherSchedule = require('../models/TeacherSchedule');
const GradeThreshold = require('../models/GradeThreshold');
const Notification = require('../models/Notification');
const Subject = require('../models/Subject');
const Batch = require('../models/Batch');
const Teacher = require('../models/Teacher');
const Student = require('../models/Student');

// GET /api/bootstrap - Bundles common app state into a single high-speed call
router.get('/', protect, async (req, res) => {
  try {
    const role = req.user.role;
    const userEmail = String(req.user.email || '').trim().toLowerCase();

    // Query all standard collections concurrently with lean() for maximum speed
    const [
      courses,
      tests,
      schedule,
      thresholdDoc,
      notifs,
      subjects,
      batches,
      teachers
    ] = await Promise.all([
      Course.find().lean(),
      EntryTest.find().lean(),
      TeacherSchedule.find().lean(),
      GradeThreshold.findOne().lean(),
      Notification.find({
        $or: [
          { userId: String(req.user._id) },
          { recipientEmail: userEmail }
        ]
      }).sort({ createdAt: -1 }).limit(50).lean(),
      Subject.find().lean(),
      Batch.find().lean(),
      Teacher.find().select('-password').lean()
    ]);

    const defaultThresholds = [
      { min: 90, grade: 'A+' }, { min: 85, grade: 'A' }, { min: 80, grade: 'A-' },
      { min: 75, grade: 'B+' }, { min: 70, grade: 'B' }, { min: 65, grade: 'B-' },
      { min: 60, grade: 'C+' }, { min: 55, grade: 'C' }, { min: 50, grade: 'D' },
      { min: 0,  grade: 'F' },
    ];
    const thresholds = (thresholdDoc && Array.isArray(thresholdDoc.thresholds) && thresholdDoc.thresholds.length)
      ? thresholdDoc.thresholds
      : (Array.isArray(thresholdDoc) && thresholdDoc[0]?.thresholds)
        ? thresholdDoc[0].thresholds
        : defaultThresholds;

    let currentStudent = null;
    let currentTeacher = null;
    let students = [];

    if (role === 'student') {
      const emailRegex = new RegExp('^' + userEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
      currentStudent = await Student.findOne({ email: emailRegex }).select('-password').lean();
      if (!currentStudent && req.user.name) {
        currentStudent = await Student.findOne({ name: req.user.name }).select('-password').lean();
      }
    } else if (role === 'teacher') {
      const emailRegex = new RegExp('^' + userEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$', 'i');
      currentTeacher = await Teacher.findOne({ email: emailRegex }).select('-password').lean();
      if (!currentTeacher && req.user.name) {
        currentTeacher = await Teacher.findOne({ name: req.user.name }).select('-password').lean();
      }
      students = await Student.find().select('-password').lean();
    } else if (role === 'admin') {
      students = await Student.find().select('-password').lean();
    }

    res.json({
      courses,
      tests,
      schedule,
      thresholds,
      notifs,
      subjects,
      batches,
      teachers,
      students,
      currentStudent,
      currentTeacher,
      timestamp: Date.now()
    });
  } catch (err) {
    console.error('Bootstrap API error:', err);
    res.status(500).json({ message: 'Bootstrap failed', error: err.message });
  }
});

module.exports = router;
