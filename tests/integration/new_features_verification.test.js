const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const jwt = require('jsonwebtoken');

let mongod;
let app;
let User, Student, Teacher, Course, Batch, Quiz, AttendanceRecord, Notification;

async function setup() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test-secret-key-12345';
  process.env.PORT = '0';

  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();
  await mongoose.connect(uri);

  app = require('../../server');
  User = require('../../models/User');
  Student = require('../../models/Student');
  Teacher = require('../../models/Teacher');
  Course = require('../../models/Course');
  Batch = require('../../models/Batch');
  Quiz = require('../../models/Quiz');
  AttendanceRecord = require('../../models/AttendanceRecord');
  Notification = require('../../models/Notification');
}

function makeToken(user) {
  return jwt.sign(
    { id: user._id, email: user.email, role: user.role, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function runTests() {
  await setup();
  console.log('--- Starting verification tests ---');

  // Create users
  const adminUser = await User.create({ name: 'Admin', email: 'admin@mr.pk', password: 'hash', role: 'admin' });
  const teacherUser = await User.create({ name: 'Fatima', email: 'fatima@mr.pk', password: 'hash', role: 'teacher' });
  const studentUser = await User.create({ name: 'Ahmed', email: 'ahmed@mr.pk', password: 'hash', role: 'student' });

  const teacher = await Teacher.create({
    id: 'T001',
    name: 'Fatima',
    email: 'fatima@mr.pk',
    phone: '0300-1234567',
    subjects: ['Biology'],
    courseIds: [101]
  });
  const student = await Student.create({
    id: 'S001',
    name: 'Ahmed',
    email: 'ahmed@mr.pk',
    rollNo: 'MR-24MDCAT-001',
    phone: '0311-2345678',
    guardianName: 'Father',
    guardianPhone: '0322-3456789',
    gender: 'Male',
    city: 'Lahore',
    enrolledCourseIds: [101, 102],
    attendanceDetail: [],
    quizScores: [],
    assignments: []
  });

  const course = await Course.create({
    id: 101,
    title: 'MDCAT Biology Advanced',
    subject: 'Biology',
    teacher: 'T001',
    batchId: 'B01',
    weeks: [{
      num: 1,
      title: 'Cell Biology',
      topics: [{
        id: 'top-101',
        title: 'Cell Structure and Function',
        num: '1.1',
        contents: [
          { type: 'notes', label: 'Cell Notes', url: 'https://mr.pk/cell.pdf' },
          { type: 'assign', totalMarks: 10, detail: 'Cell organelles assignment' },
          { type: 'quiz', questions: [
            { q: 'What is the powerhouse of the cell?', options: ['Mitochondria', 'Nucleus', 'Ribosome', 'Golgi'], correct: 0, explanation: 'Mitochondria produces ATP.' }
          ]}
        ]
      }]
    }]
  });

  const course2 = await Course.create({
    id: 102,
    title: 'MDCAT Chemistry Basics',
    subject: 'Chemistry',
    teacher: 'T001',
    batchId: 'B01',
    weeks: []
  });

  const studentToken = makeToken(studentUser);
  const teacherToken = makeToken(teacherUser);
  const adminToken = makeToken(adminUser);

  // 1. Create a quiz
  console.log('1. Testing Quiz Creation...');
  const createQuizRes = await request(app)
    .post('/api/quizzes')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      title: 'MDCAT Cell Organelles Test',
      courseId: 101,
      timeLimit: 15,
      published: true,
      questions: [
        { q: 'Primary site of lipid synthesis?', options: ['Smooth ER', 'Rough ER', 'Lysosome', 'Vacuole'], correct: 0, explanation: 'Smooth ER synthesizes lipids.' },
        { q: 'Site of protein translation?', options: ['Ribosome', 'Centrosome', 'Peroxisome', 'Cilia'], correct: 0, explanation: 'Ribosomes translate mRNA.' }
      ]
    });
  if (createQuizRes.status !== 201) throw new Error('Create quiz failed: ' + JSON.stringify(createQuizRes.body));
  const quizId = createQuizRes.body._id;
  console.log('✓ Quiz created with ID:', quizId);

  // 2. Study Notes Endpoint
  console.log('2. Testing Study Notes Endpoint...');
  const notesRes = await request(app)
    .get(`/api/quizzes/${quizId}/study-notes`)
    .set('Authorization', `Bearer ${studentToken}`);
  if (notesRes.status !== 200 || !notesRes.body.keyPoints || !notesRes.body.tacticalTips) {
    throw new Error('Study notes failed: ' + JSON.stringify(notesRes.body));
  }
  console.log('✓ Study notes returned with', notesRes.body.keyPoints.length, 'key points.');

  // 3. AI Re-attempt Quiz Generation (at least 10 MCQs)
  console.log('3. Testing AI Re-attempt Quiz Generator (>= 10 MCQs)...');
  const aiGenRes = await request(app)
    .post(`/api/quizzes/${quizId}/generate-ai-reattempt`)
    .set('Authorization', `Bearer ${studentToken}`);
  if (aiGenRes.status !== 200) throw new Error('AI Gen failed: ' + JSON.stringify(aiGenRes.body));
  if (!Array.isArray(aiGenRes.body.questions) || aiGenRes.body.questions.length < 10) {
    throw new Error('Expected at least 10 questions, got: ' + aiGenRes.body.questions?.length);
  }
  console.log('✓ AI Re-attempt Quiz generated', aiGenRes.body.questions.length, 'questions.');
  const aiQuestions = aiGenRes.body.questions;

  // 4. Student Attempt 1
  console.log('4. Testing Student Attempt 1 Submission...');
  const attempt1Res = await request(app)
    .post(`/api/quizzes/${quizId}/attempt`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ answers: [0, 0] });
  if (attempt1Res.status !== 200 || attempt1Res.body.attemptNum !== 1 || attempt1Res.body.attemptsRemaining !== 1) {
    throw new Error('Attempt 1 failed: ' + JSON.stringify(attempt1Res.body));
  }
  console.log('✓ Attempt 1 completed. Score:', attempt1Res.body.score, 'Remaining attempts:', attempt1Res.body.attemptsRemaining);

  // 5. Student Attempt 2 (with AI Questions)
  console.log('5. Testing Student Attempt 2 Submission (AI Variant)...');
  const aiAnswers = aiQuestions.map(q => q.correct); // All correct
  const attempt2Res = await request(app)
    .post(`/api/quizzes/${quizId}/attempt`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ answers: aiAnswers, questions: aiQuestions, isAIRetry: true });
  if (attempt2Res.status !== 200 || attempt2Res.body.attemptNum !== 2 || attempt2Res.body.attemptsRemaining !== 0) {
    throw new Error('Attempt 2 failed: ' + JSON.stringify(attempt2Res.body));
  }
  console.log('✓ Attempt 2 completed. Score:', attempt2Res.body.score, '/', attempt2Res.body.total, 'Remaining attempts:', attempt2Res.body.attemptsRemaining);

  // 6. Attempt 3 (Should be Rejected with 403 Forbidden)
  console.log('6. Testing Attempt 3 Rejection (Max 2 Attempts Enforcement)...');
  const attempt3Res = await request(app)
    .post(`/api/quizzes/${quizId}/attempt`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ answers: [0, 1] });
  if (attempt3Res.status !== 403) {
    throw new Error('Expected 403 Forbidden for Attempt 3, got: ' + attempt3Res.status);
  }
  console.log('✓ Attempt 3 successfully blocked with 403 Forbidden:', attempt3Res.body.message);

  // 7. Schedule with Online Meeting Link
  console.log('7. Testing Schedule Meeting Link Handling...');
  const schedRes = await request(app)
    .post('/api/schedule')
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({
      courseId: 101,
      day: 'Tuesday',
      time: '11:00',
      type: 'online',
      room: 'Google Meet',
      link: 'https://meet.google.com/xyz-mindroute-test',
      duration: 60
    });
  if (schedRes.status !== 201 || schedRes.body.link !== 'https://meet.google.com/xyz-mindroute-test') {
    throw new Error('Schedule failed: ' + JSON.stringify(schedRes.body));
  }
  console.log('✓ Online schedule created with link:', schedRes.body.link);

  // 8. Low Assignment Marks Notification & Re-submission
  console.log('8. Testing Low Assignment Score Notification & Re-submission...');
  // Submit assignment
  const subRes = await request(app)
    .patch(`/api/students/${student.id}/assignments/a_top-101/submit`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ text: 'My draft assignment response.' });
  if (subRes.status !== 200) throw new Error('Assignment submission failed: ' + JSON.stringify(subRes.body));

  // Grade assignment with low score (4/10 = 40%)
  const gradeRes = await request(app)
    .patch(`/api/students/${student.id}/assignments/a_top-101/grade`)
    .set('Authorization', `Bearer ${teacherToken}`)
    .send({ marks: 4, totalMarks: 10, grade: 'F' });
  if (gradeRes.status !== 200) throw new Error('Grading failed: ' + JSON.stringify(gradeRes.body));

  // Approve grade -> triggers notification
  const appRes = await request(app)
    .patch(`/api/students/${student.id}/assignments/a_top-101/approve`)
    .set('Authorization', `Bearer ${teacherToken}`);
  if (appRes.status !== 200) throw new Error('Approve failed: ' + JSON.stringify(appRes.body));

  // Verify notification was generated for low score
  const notifs = await Notification.find({ userId: String(studentUser._id) });
  const lowScoreNotif = notifs.find(n => n.title.includes('Low Score'));
  if (!lowScoreNotif) throw new Error('Expected low score notification, found: ' + JSON.stringify(notifs));
  console.log('✓ Low score notification created:', lowScoreNotif.title, '->', lowScoreNotif.body);

  // Re-submission of low-scoring assignment should be ALLOWED
  const resubRes = await request(app)
    .patch(`/api/students/${student.id}/assignments/a_top-101/submit`)
    .set('Authorization', `Bearer ${studentToken}`)
    .send({ text: 'My improved, revised assignment response.' });
  if (resubRes.status !== 200) throw new Error('Re-submission failed: ' + JSON.stringify(resubRes.body));
  console.log('✓ Low-scoring assignment successfully re-submitted by student.');

  // 9. Attendance Recompute guarantees all registered subjects
  console.log('9. Testing Attendance Recompute guarantees all registered subjects...');
  const { recomputeStudentAttendance } = require('../../utils/recomputeAttendance');
  await recomputeStudentAttendance([student.id]);
  const updatedStudent = await Student.findOne({ id: student.id }).lean();
  const subjects = (updatedStudent.attendanceDetail || []).map(a => a.subject);
  if (!subjects.includes('Biology') || !subjects.includes('Chemistry')) {
    throw new Error('Expected both Biology and Chemistry in attendanceDetail, got: ' + JSON.stringify(subjects));
  }
  console.log('✓ All registered enrolled subjects preserved in attendanceDetail:', subjects);

  // 10. AI Quiz Option Randomization & Answer Distribution
  console.log('10. Testing AI Quiz Option Randomization & Answer Distribution...');
  const { randomizeQuestionOptions, generateAIQuizQuestions } = require('../../utils/aiQuizGenerator');
  const sampleQ = {
    q: 'Sample MDCAT Question?',
    options: ['Correct Answer', 'Wrong 1', 'Wrong 2', 'Wrong 3'],
    correct: 0,
    explanation: 'Conceptual reasoning.'
  };
  const randomizedQ = randomizeQuestionOptions(sampleQ);
  if (randomizedQ.options[randomizedQ.correct] !== 'Correct Answer') {
    throw new Error('Option randomization broke answer consistency: expected "Correct Answer", got ' + randomizedQ.options[randomizedQ.correct]);
  }
  // Run 100 randomizations to verify uniform option distribution (not always A)
  const answerIndices = new Set();
  for (let i = 0; i < 100; i++) {
    const r = randomizeQuestionOptions(sampleQ);
    answerIndices.add(r.correct);
  }
  if (answerIndices.size < 4) {
    throw new Error('Options failed to distribute across all 4 positions: ' + Array.from(answerIndices));
  }
  console.log('✓ AI Quiz Options successfully randomized across all positions: A, B, C, D');

  // 11. Bootstrap endpoint returns thresholds as flat array and user notifications instantly
  console.log('11. Testing Bootstrap Thresholds and Notifications...');
  const bootRes = await request(app)
    .get('/api/bootstrap')
    .set('Authorization', `Bearer ${studentToken}`);
  if (bootRes.status !== 200) throw new Error('Bootstrap failed: ' + bootRes.status);
  if (!Array.isArray(bootRes.body.thresholds) || typeof bootRes.body.thresholds[0].min !== 'number') {
    throw new Error('Bootstrap thresholds must be a flat array of {min, grade}, got: ' + JSON.stringify(bootRes.body.thresholds));
  }
  if (!Array.isArray(bootRes.body.notifs) || bootRes.body.notifs.length === 0) {
    throw new Error('Bootstrap should immediately return student notifications, got: ' + JSON.stringify(bootRes.body.notifs));
  }
  console.log('✓ Bootstrap returned flat thresholds and instant student notifications.');

  console.log('\n========================================');
  console.log('ALL VERIFICATION CHECKS PASSED (11/11)!');
  console.log('========================================');

  await mongoose.disconnect();
  await mongod.stop();
  process.exit(0);
}

runTests().catch(err => {
  console.error('Test script failed:', err);
  if (mongod) mongod.stop();
  process.exit(1);
});
