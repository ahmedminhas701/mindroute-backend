const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');

const outputDir = path.resolve(__dirname, '..');

function createDoc(outputPath, docTitle, docSubtitle, buildContent) {
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 50, bottom: 50, left: 50, right: 50 },
    bufferPages: true
  });

  const writeStream = fs.createWriteStream(outputPath);
  doc.pipe(writeStream);

  // Document Cover / Header
  doc.fillColor('#0F294A').fontSize(22).font('Helvetica-Bold').text('Mind Route Academy LMS');
  doc.fillColor('#1E3A8A').fontSize(14).font('Helvetica-Bold').text(docTitle);
  doc.fillColor('#475569').fontSize(10).font('Helvetica').text(docSubtitle);
  doc.moveDown(0.4);

  // Metadata block
  doc.strokeColor('#CBD5E1').lineWidth(1).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(0.5);
  doc.fillColor('#64748B').fontSize(8.5).font('Helvetica').text(
    `Document Version: 2.4.0  |  Target Audience: Client & Technical Stakeholders  |  Release Date: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}`
  );
  doc.moveDown(0.8);

  // Render Document-Specific Content
  buildContent(doc);

  // Add running headers & footers to all pages
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);

    // Running Header (pages > 0)
    if (i > range.start) {
      doc.fillColor('#64748B').fontSize(7.5).font('Helvetica')
         .text('Mind Route Academy LMS  |  ' + docTitle, 50, 30, { align: 'left' });
      doc.strokeColor('#E2E8F0').lineWidth(0.5).moveTo(50, 42).lineTo(545, 42).stroke();
    }

    // Running Footer
    doc.strokeColor('#E2E8F0').lineWidth(0.5).moveTo(50, 785).lineTo(545, 785).stroke();
    doc.fillColor('#64748B').fontSize(8).font('Helvetica')
       .text('Institutional Confidential Document  -  Mind Route Academy', 50, 792, { align: 'left' });
    doc.fillColor('#64748B').fontSize(8).font('Helvetica')
       .text(`Page ${i + 1} of ${range.count}`, 450, 792, { align: 'right', width: 95 });
  }

  doc.end();
  return new Promise((resolve, reject) => {
    writeStream.on('finish', () => resolve(outputPath));
    writeStream.on('error', reject);
  });
}

function addSectionHeader(doc, title) {
  if (doc.y > 690) doc.addPage();
  doc.moveDown(0.6);
  doc.fillColor('#0F294A').fontSize(12.5).font('Helvetica-Bold').text(title);
  doc.moveDown(0.2);
  doc.strokeColor('#CBD5E1').lineWidth(0.75).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(0.5);
}

function addParagraph(doc, text) {
  if (doc.y > 720) doc.addPage();
  doc.fillColor('#334155').fontSize(9).font('Helvetica').text(text, { lineGap: 2.5 });
  doc.moveDown(0.4);
}

function addBullet(doc, boldLabel, text) {
  if (doc.y > 725) doc.addPage();
  doc.fillColor('#1E3A8A').fontSize(9).font('Helvetica-Bold').text('•  ' + boldLabel + ': ', { continued: true });
  doc.fillColor('#334155').fontSize(9).font('Helvetica').text(text, { lineGap: 2 });
  doc.moveDown(0.2);
}

function addTable(doc, headers, rows, colWidths) {
  if (doc.y > 640) doc.addPage();
  const startX = 50;
  let currentY = doc.y + 4;

  // Header row
  doc.rect(startX, currentY, 495, 20).fill('#F1F5F9');
  let x = startX;
  headers.forEach((h, i) => {
    doc.fillColor('#0F294A').fontSize(8.5).font('Helvetica-Bold').text(h, x + 5, currentY + 5, { width: colWidths[i] - 10, align: 'left' });
    x += colWidths[i];
  });
  currentY += 20;

  // Rows
  rows.forEach((row, rIdx) => {
    if (currentY > 730) {
      doc.addPage();
      currentY = 60;
    }
    const bg = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    doc.rect(startX, currentY, 495, 18).fill(bg);
    doc.strokeColor('#E2E8F0').lineWidth(0.5).rect(startX, currentY, 495, 18).stroke();

    x = startX;
    row.forEach((cell, cIdx) => {
      doc.fillColor('#334155').fontSize(8).font('Helvetica').text(String(cell), x + 5, currentY + 4, { width: colWidths[cIdx] - 10, align: 'left' });
      x += colWidths[cIdx];
    });
    currentY += 18;
  });

  doc.y = currentY + 8;
}

async function generateTechDoc() {
  const filePath = path.join(outputDir, 'MindRoute_Technical_Architecture_Guide.pdf');
  await createDoc(
    filePath,
    'Technical Architecture & Systems Engineering Guide',
    'Enterprise Full-Stack Architecture, Data Schemas, APIs, Attendance Engine & Deployment',
    doc => {
      addSectionHeader(doc, '1. System Topology & Technology Stack');
      addParagraph(doc, 'Mind Route Academy LMS is engineered as a robust, production-grade learning management platform tailored for high-stakes Pakistani entrance examination preparation (MDCAT, ECAT, BCAT, NTS). The system follows an asynchronous, event-driven Node.js/Express service architecture connected to a MongoDB document datastore with client-side reactive rendering.');
      
      addTable(doc,
        ['Component', 'Technology Selected', 'Architectural Role & Capability'],
        [
          ['Backend Server', 'Node.js (LTS v20+) & Express.js', 'RESTful API gateway, route orchestration, business logic'],
          ['Persistence Layer', 'MongoDB & Mongoose ODM', 'Schema-enforced JSON document storage with atomic subdocuments'],
          ['Authentication', 'JSON Web Tokens (JWT) & bcryptjs', 'Stateless Bearer auth, salted PBKDF2 hashing, role ACL'],
          ['Document Engine', 'PDFKit (Native CJS)', 'Institutional PDF streaming for study notes and compliance audits'],
          ['AI Practice Engine', 'Gemini / OpenAI API + Domain Banks', 'Dual-engine: live LLM API with non-repeating algorithmic bank'],
          ['Frontend Shell', 'Modern HTML5, Vanilla ES6+, CSS Grid', 'Zero-overhead client UI, Fast Flex grid attendance, zero bloat']
        ],
        [100, 160, 235]
      );

      addSectionHeader(doc, '2. Database Schemas & Data Model Relationships');
      addParagraph(doc, 'The database design enforces relational integrity while retaining document flexibility. Key models are indexed to guarantee sub-millisecond lookups:');
      
      addBullet(doc, 'User & Credential Model', 'Manages identity credentials, hashed passwords, active roles (admin, teacher, student), last login timestamps, and account status.');
      addBullet(doc, 'Student Entity (Student.js)', 'Stores roll numbers, batch associations, enrolledCourseIds array, attendanceDetail per subject (attended, total, percentage), assignments, and quizScores subdocuments.');
      addBullet(doc, 'Teacher Entity (Teacher.js)', 'Maintains assigned subjects, phone contacts, qualification records, and courseIds references.');
      addBullet(doc, 'Course & Curriculum (Course.js)', 'Hierarchical tree: Course contains weeks array; each week contains topics; each topic contains contents (videos, notes, links, assignments, quizzes) and automated completion criteria.');
      addBullet(doc, 'Batch Architecture (Batch.js)', 'Defines the academic grouping, target entry test (MDCAT, ECAT, etc.), student roster, and the deterministic subjectTeachers mapping.');
      addBullet(doc, 'Attendance Grid (Attendance.js)', 'FAST-NUCES Flex model matrix storing records per course with session dates, student roll numbers, status (P/A/L), and duration.');

      addSectionHeader(doc, '3. The Attendance Engine: FAST-NUCES Flex Grid Model');
      addParagraph(doc, 'The attendance module implements the rigorous standard of top Pakistani engineering and medical universities. Key engineering specifications include:');
      addBullet(doc, 'Session-Column Matrix', 'Teachers manage a matrix where rows represent students and columns represent actual held class dates. No fictitious schedules or pre-filled days exist.');
      addBullet(doc, 'Real-Time Recomputation Utility (recomputeAttendance.js)', 'Whenever a teacher marks or modifies a session, an atomic pipeline aggregates attended hours versus total lecture hours, recalculating individual and subject percentages immediately.');
      addBullet(doc, 'Dual-Portal Synchronization', 'The student portal instantly reflects updated attendance percentages, total absent hours, and color-coded status badges (Good >= 85%, Warning >= 75%, Critical < 75%).');
      addBullet(doc, 'Direct Lecture Row Inversion', 'For individual students, the matrix flips into a clean chronological lecture-by-lecture log with Lecture #, Date, Duration, and Presence indicator.');

      addSectionHeader(doc, '4. Two-Attempt Assessment & Adaptive AI Practice Engine');
      addParagraph(doc, 'To prevent memorization and ensure authentic academic mastery, quiz evaluations enforce a strict two-attempt lifecycle:');
      addBullet(doc, 'Attempt 1 (Teacher Assessment)', 'Students take the formal curriculum quiz constructed by their instructor. Performance is recorded immediately.');
      addBullet(doc, 'Threshold Evaluation (< 70%)', 'If a student scores below 70%, the system flags "Improvement Needed" on both the course page and performance transcript, opening Attempt 2.');
      addBullet(doc, 'Attempt 2 (Fresh AI-Generated Set)', 'The student is provided an AI Study Guide before taking a brand-new set of at least 10 high-yield questions. The dual engine guarantees that Attempt 2 never repeats Attempt 1 items.');
      addBullet(doc, 'Strict Capping & Permanent Audit', 'Both attempts are tracked in the student record (Attempt 1 vs Attempt 2). A third attempt is strictly blocked (HTTP 403 Forbidden).');

      addSectionHeader(doc, '5. Security, Input Validation & Reliability');
      addBullet(doc, 'Role-Based Access Control (RBAC)', 'Every API endpoint is protected by JWT verification and role restrictions (restrictTo("admin"), restrictTo("teacher"), restrictTo("student")).');
      addBullet(doc, 'Input Sanitization (utils/validate.js)', 'Defends against XSS, NoSQL injection, and malformed inputs with regex verification, range checks, and safe text normalization.');
      addBullet(doc, 'Modern Mongoose Compatibility', 'All atomic queries utilize returnDocument: "after" complying with MongoDB Driver v6/v7 standards.');

      addSectionHeader(doc, '6. Production Deployment & Operational Guidelines');
      addParagraph(doc, 'For high-availability institutional deployment, standard practices include running the Node process under PM2 clustering or Docker containers behind an Nginx reverse proxy with SSL termination and automated MongoDB Atlas automated snapshots.');
    }
  );
  console.log('Generated Technical Guide PDF:', filePath);
}

async function generateFeaturesDoc() {
  const filePath = path.join(outputDir, 'MindRoute_LMS_Complete_System_and_Features_Guide.pdf');
  await createDoc(
    filePath,
    'Comprehensive LMS Features & Operational Guide',
    'Executive System Overview, Portal Capabilities, Workflows & Academic Standard Procedures',
    doc => {
      addSectionHeader(doc, '1. Executive Overview');
      addParagraph(doc, 'Mind Route Academy LMS is a complete, purpose-built institutional learning platform designed to manage the full academic lifecycle of students preparing for competitive Pakistani entrance examinations including MDCAT (UHS/SZABMU/NUMS), ECAT (UET), BCAT/NUST/FAST, and NTS/GAT. The system bridges administrators, faculty, and candidates through three specialized portals.');

      addSectionHeader(doc, '2. Portal 1: Administrator Operations & Academy Governance');
      addParagraph(doc, 'The Administrator Portal provides master oversight over institutional operations, academic rosters, and institutional finances:');
      
      addBullet(doc, 'Institutional Analytics Dashboard', 'Visualizes real-time candidate enrollment counts, active batches, faculty distribution, attendance compliance rates, and pending admission inquiries.');
      addBullet(doc, 'Batch & Program Structuring', 'Create academic batches linked to specific test categories (e.g. MDCAT 2026 Batch A). The system maps one primary faculty instructor per subject and automatically enrolls students.');
      addBullet(doc, 'Course Directory & Advanced Filtering', 'Supervise all courses across the academy. Features multi-criteria filters by Course Title, Academic Subject, Faculty Instructor, Batch Group, and Curriculum readiness.');
      addBullet(doc, 'Student & Teacher Lifecycle Management', 'Create and modify candidate profiles, generate standardized roll numbers, securely reset student passwords, and monitor academic standing.');
      addBullet(doc, 'Fee & Payment Verification', 'Track fee installments, verify bank transaction receipts, mark payment clearance, and grant full portal access.');

      addSectionHeader(doc, '3. Portal 2: Teacher Portal & Curriculum Studio');
      addParagraph(doc, 'The Teacher Portal empowers faculty members to deliver content, monitor subject cohorts, and conduct real-time evaluations:');

      addBullet(doc, 'Modular Curriculum Builder', 'Build course syllabi organized into academic weeks and granular topics. For each topic, teachers upload lecture videos, PDF lecture notes, reference resources, assignments, and quizzes.');
      addBullet(doc, 'Institutional Attendance Matrix', 'Select a course cohort, click "+ Add Session Date" (defaulting to today or any past date), and mark student presence (Present, Absent, Late). Changes update student records immediately.');
      addBullet(doc, 'Interactive Schedule & Class Launcher', 'View weekly timetable cards. Faculty can launch online classes with a single click, copy meeting URLs, or edit class rooms and schedules on the fly.');
      addBullet(doc, 'Assignment Review & Grading Workbench', 'Inspect student text submissions and uploaded documents (PDF, DOCX, images). Assign numeric marks, letter grades, and constructive feedback.');

      addSectionHeader(doc, '4. Portal 3: Student Learning Hub & AI Study Assistant');
      addParagraph(doc, 'The Student Portal is tailored for candidates to maximize entrance examination scores through transparent progress tracking:');

      addBullet(doc, 'Automated Curriculum Progress Tracking', 'Topics containing study notes, video lectures, and reference links are marked complete automatically upon review. Topics with quizzes and assignments automatically verify submission before marking complete.');
      addBullet(doc, 'Multi-Topic AI Study Assistant & PDF Generator', 'Candidates can open the AI Study Guide modal, select single or multiple topics across their course, generate high-yield summaries with tactical entrance test tips, and download clean reference PDFs.');
      addBullet(doc, 'Two-Attempt Adaptive Quizzing', 'Attempt 1 evaluates core curriculum knowledge. If score is under 70%, the student receives "Improvement Needed" guidance and unlocks Attempt 2 (a fresh, non-repeating 10-question quiz).');
      addBullet(doc, 'Attendance Audit Log', 'Real-time FAST-NUCES Flex attendance tracking showing attended lectures, missed hours, and overall attendance percentage with critical threshold warnings.');
      addBullet(doc, 'Unified Course Search & Filters', 'Search enrolled courses by title, filter by academic subject, or filter by completion status (In Progress vs Completed).');

      addSectionHeader(doc, '5. Standard Operating Procedures (SOPs)');
      addTable(doc,
        ['Workflow Stage', 'Responsible Role', 'Standard Operating Action'],
        [
          ['Batch Setup', 'Administrator', 'Create Batch, define target test, map subject teachers. Students auto-enrolled.'],
          ['Curriculum Publish', 'Teacher', 'Navigate to My Courses, add weeks, add topics with videos, notes, quizzes.'],
          ['Attendance Audit', 'Teacher', 'Open Attendance Sheet, add session date, mark P/A/L, save. Live updates sent.'],
          ['Candidate Study', 'Student', 'Review materials, attempt quiz. If score < 70%, study AI notes & take Attempt 2.'],
          ['Fee Clearance', 'Administrator', 'Verify bank deposit receipt, toggle fee status to Paid. Confirmation logged.']
        ],
        [100, 95, 300]
      );
    }
  );
  console.log('Generated Features Guide PDF:', filePath);
}

async function main() {
  try {
    await generateTechDoc();
    await generateFeaturesDoc();
    console.log('All institutional client PDFs generated successfully!');
  } catch (err) {
    console.error('PDF Generation failed:', err);
    process.exit(1);
  }
}

main();
