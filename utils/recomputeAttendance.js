const AttendanceRecord = require('../models/AttendanceRecord');
const Student = require('../models/Student');
const Course = require('../models/Course');

/**
 * Rebuilds a student's attendanceDetail/attendance fields from scratch, from
 * every AttendanceRecord they appear in and all courses they are enrolled in.
 *
 * Marks present, late, or absent:
 * - 'present': counts as attended
 * - 'late': attended with late status
 * - 'absent': missed
 */
async function recomputeStudentAttendance(studentIds) {
  for (const studentId of studentIds) {
    const student = await Student.findOne({ id: studentId }).lean();
    if (!student) continue;

    const bySubject = new Map();

    // Ensure EVERY enrolled course subject is represented in attendanceDetail
    const enrolledCourses = await Course.find({ id: { $in: student.enrolledCourseIds || [] } }).lean();
    enrolledCourses.forEach(c => {
      const subj = c.subject || c.title || 'General';
      if (subj && !bySubject.has(subj)) {
        bySubject.set(subj, { total: 0, attended: 0, late: 0, missed: 0 });
      }
    });

    const records = await AttendanceRecord.find({ 'entries.studentId': studentId }).lean();
    records.forEach(r => {
      const entry = (r.entries || []).find(e => e.studentId === studentId);
      if (!entry) return;
      const subj = r.subject || 'General';
      const row = bySubject.get(subj) || { total: 0, attended: 0, late: 0, missed: 0 };
      row.total += 1;
      const isAttended = entry.status === 'present' || entry.status === 'late' || (entry.present && entry.status !== 'absent');
      if (isAttended) {
        row.attended += 1;
        if (entry.status === 'late') row.late += 1;
      } else {
        row.missed += 1;
      }
      bySubject.set(subj, row);
    });

    const attendanceDetail = [...bySubject.entries()].map(([subject, v]) => ({
      subject,
      total: v.total,
      attended: v.attended,
      missed: v.missed,
      late: v.late,
    }));

    const totalAll = attendanceDetail.reduce((a, b) => a + b.total, 0);
    const attendedAll = attendanceDetail.reduce((a, b) => a + b.attended, 0);
    const overall = totalAll ? Math.round((attendedAll / totalAll) * 100) : 100;

    await Student.updateOne({ id: studentId }, { $set: { attendanceDetail, attendance: overall } });
  }
}

module.exports = { recomputeStudentAttendance };
