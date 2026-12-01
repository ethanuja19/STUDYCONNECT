const mongoose = require('mongoose');
const config = require('../config/env');
const connectDB = require('../config/db');
const User = require('../models/User');
const Course = require('../models/Course');
const Subscription = require('../models/Subscription');
const Review = require('../models/Review');
const Report = require('../models/Report');
const LessonProgress = require('../models/LessonProgress');
const { recalculateCourseStats, calculateNextBillingDate } = require('../services/accessService');

async function seedDatabase() {
  await connectDB(config.mongodbUri);

  console.log('Clearing existing StudyConnect collections...');
  await Promise.all([
    User.deleteMany({}),
    Course.deleteMany({}),
    Subscription.deleteMany({}),
    Review.deleteMany({}),
    Report.deleteMany({}),
    LessonProgress.deleteMany({}),
  ]);

  console.log('Creating demo users...');
  const [learner, learnerTwo, creatorAlex, creatorMaya, admin] = await User.create([
    {
      name: 'Jordan Lee',
      email: 'learner@skillconnect.dev',
      password: 'Password123!',
      role: 'learner',
      bio: 'Aspiring full-stack developer learning JavaScript, APIs, and product design.',
      skills: ['HTML', 'CSS', 'JavaScript'],
    },
    {
      name: 'Samira Patel',
      email: 'samira@skillconnect.dev',
      password: 'Password123!',
      role: 'learner',
      bio: 'Data analyst exploring Python, SQL, and UI systems.',
      skills: ['Python', 'SQL', 'Analytics'],
    },
    {
      name: 'Alex Rivera',
      email: 'alex@skillconnect.dev',
      password: 'Password123!',
      role: 'creator',
      bio: 'Staff Software Engineer & instructor teaching practical Node.js, REST APIs, and MongoDB.',
      skills: ['Node.js', 'Express', 'MongoDB', 'React', 'Docker'],
    },
    {
      name: 'Maya Chen',
      email: 'maya@skillconnect.dev',
      password: 'Password123!',
      role: 'creator',
      bio: 'Product Designer and Applied Data Scientist helping creators ship thoughtful software.',
      skills: ['UI/UX Design', 'Bootstrap', 'Python', 'Data Visualization'],
    },
    {
      name: 'StudyConnect Admin',
      email: 'admin@skillconnect.dev',
      password: 'Admin123!',
      role: 'admin',
      bio: 'Platform moderator and trust & safety administrator.',
      skills: ['Moderation', 'Platform Operations'],
    },
  ]);

  console.log('Creating sample courses...');
  const courses = await Course.create([
    {
      title: 'Full-Stack Node.js, Express & MongoDB Bootcamp',
      shortDescription:
        'Build production-ready REST APIs, JWT authentication, and scalable MongoDB schemas from scratch.',
      description:
        'Master backend web development by building real-world services with Node.js, Express.js, and MongoDB. You will design Mongoose data models, secure endpoints with JWT and bcrypt, handle file uploads, and deploy clean architectures.',
      thumbnail: '/images/course-node.svg',
      category: 'Web Development',
      skillLevel: 'Intermediate',
      learningOutcomes: [
        'Design normalized and embedded MongoDB schemas with Mongoose',
        'Implement secure JWT authentication and role-based access control',
        'Build RESTful APIs with clean controller-service separation',
        'Handle validation, rate limiting, and structured error responses',
      ],
      requirements: [
        'Basic familiarity with JavaScript ES6+',
        'Node.js 18+ and MongoDB installed locally',
      ],
      subscriptionPrice: 19,
      billingPeriod: 'monthly',
      status: 'Published',
      isFeatured: true,
      createdBy: creatorAlex._id,
      sections: [
        {
          title: 'Getting Started & API Architecture',
          order: 1,
          lessons: [
            {
              title: 'Course Overview & Project Structure',
              order: 1,
              durationMinutes: 8,
              isFreePreview: true,
              contentType: 'mixed',
              videoUrl: 'https://www.youtube.com/watch?v=Oe421EPjeBE',
              textContent:
                'Welcome to the bootcamp! In this free preview, we walk through how to structure a maintainable Express.js backend using separate config, models, middleware, controllers, and routes folders.',
              resourceLinks: [
                { label: 'Express.js Official Routing Guide', url: 'https://expressjs.com/en/guide/routing.html' },
              ],
            },
            {
              title: 'Setting Up Environment Variables & MongoDB Connection',
              order: 2,
              durationMinutes: 12,
              isFreePreview: true,
              contentType: 'text',
              textContent:
                'Never hard-code database URIs or JWT secrets. Use dotenv to load configuration at startup and fail fast when required production secrets are missing.',
              resourceLinks: [
                { label: 'Mongoose Connection Docs', url: 'https://mongoosejs.com/docs/connections.html' },
              ],
            },
            {
              title: 'Designing Protected Routes with JWT Middleware',
              order: 3,
              durationMinutes: 18,
              isFreePreview: false,
              contentType: 'mixed',
              videoUrl: 'https://www.youtube.com/watch?v=mbsmsi7l3r4',
              textContent:
                'Subscriber-only deep dive: We verify Bearer tokens with jsonwebtoken, load the user without their password hash, and enforce role-based authorization middleware.',
              resourceLinks: [
                { label: 'JWT.io Introduction', url: 'https://jwt.io/introduction' },
              ],
            },
          ],
        },
        {
          title: 'Subscriptions, Access Control & Production Readiness',
          order: 2,
          lessons: [
            {
              title: 'Server-Side Content Gating Patterns',
              order: 1,
              durationMinutes: 15,
              isFreePreview: false,
              contentType: 'text',
              textContent:
                'Never rely solely on hiding buttons in the frontend. Always sanitize course payloads on the server and validate active subscription status before returning paid lesson content.',
            },
            {
              title: 'Centralized Error Handling & Rate Limiting',
              order: 2,
              durationMinutes: 14,
              isFreePreview: false,
              contentType: 'text',
              textContent:
                'Learn how to map Mongoose CastError, ValidationError, and duplicate key errors into clean HTTP 400/409 responses while protecting login endpoints with express-rate-limit.',
            },
          ],
        },
      ],
    },
    {
      title: 'Modern UI Engineering with Bootstrap 5 & CSS',
      shortDescription:
        'Design responsive, accessible web interfaces using Bootstrap 5 utilities, custom CSS tokens, and clean JavaScript.',
      description:
        'Bridge the gap between design and frontend engineering. Learn how to craft polished dashboards, responsive navigation bars, accessible forms, and clean card grids using Bootstrap 5 and modern CSS without heavy frontend frameworks.',
      thumbnail: '/images/course-ui.svg',
      category: 'UI/UX Design',
      skillLevel: 'Beginner',
      learningOutcomes: [
        'Master Bootstrap 5 grid, spacing, and responsive breakpoints',
        'Build custom color systems with CSS variables',
        'Create accessible modals, toasts, and form validation flows',
        'Connect vanilla JavaScript fetch clients to REST APIs',
      ],
      requirements: ['Basic HTML and CSS knowledge', 'Any modern code editor'],
      subscriptionPrice: 15,
      billingPeriod: 'monthly',
      status: 'Published',
      isFeatured: true,
      createdBy: creatorMaya._id,
      sections: [
        {
          title: 'Foundations of Clean Interface Design',
          order: 1,
          lessons: [
            {
              title: 'Visual Hierarchy, Spacing & Typography',
              order: 1,
              durationMinutes: 10,
              isFreePreview: true,
              contentType: 'text',
              textContent:
                'Free preview: Great UI relies on predictable spacing scales, clear contrast ratios, and concise typography. We establish a reusable CSS variable theme on top of Bootstrap 5.',
              resourceLinks: [
                { label: 'Bootstrap 5 Documentation', url: 'https://getbootstrap.com/docs/5.3/getting-started/introduction/' },
              ],
            },
            {
              title: 'Building Responsive Course Discovery Cards',
              order: 2,
              durationMinutes: 16,
              isFreePreview: false,
              contentType: 'mixed',
              textContent:
                'Subscriber lesson: Structure equal-height Bootstrap cards with badge overlays, rating summaries, and responsive grid breakpoints across mobile, tablet, and desktop.',
            },
          ],
        },
        {
          title: 'Interactive Dashboards & State Feedback',
          order: 2,
          lessons: [
            {
              title: 'Loading Skeletons, Empty States & Confirmation Modals',
              order: 1,
              durationMinutes: 14,
              isFreePreview: false,
              contentType: 'text',
              textContent:
                'Replace jarring browser alerts with accessible Bootstrap confirmation modals, inline validation feedback, and clear empty-state calls to action.',
            },
          ],
        },
      ],
    },
    {
      title: 'Practical Python for Data Analysis & Storytelling',
      shortDescription:
        'Analyze messy datasets, build reproducible notebooks, and communicate insights clearly with Python.',
      description:
        'Move from spreadsheets to reproducible Python workflows. Covers data cleaning, exploratory analysis, statistical summaries, and clear visual storytelling for product and business teams.',
      thumbnail: '/images/course-data.svg',
      category: 'Data Science',
      skillLevel: 'Beginner',
      learningOutcomes: [
        'Clean and transform tabular datasets reliably',
        'Compute meaningful cohort and retention metrics',
        'Present charts and executive summaries without clutter',
      ],
      requirements: ['No prior Python required—starts from fundamentals'],
      subscriptionPrice: 24,
      billingPeriod: 'monthly',
      status: 'Published',
      isFeatured: true,
      createdBy: creatorMaya._id,
      sections: [
        {
          title: 'Python Data Workflow Basics',
          order: 1,
          lessons: [
            {
              title: 'Setting Up Your Analysis Environment',
              order: 1,
              durationMinutes: 9,
              isFreePreview: true,
              contentType: 'text',
              textContent:
                'Free preview: Learn how to organize data projects into raw data, cleaning scripts, and repeatable summary reports.',
            },
            {
              title: 'Grouping, Aggregating & Cohort Tables',
              order: 2,
              durationMinutes: 22,
              isFreePreview: false,
              contentType: 'text',
              textContent:
                'Subscriber lesson: Turn raw event logs into monthly active subscriber retention tables and identify drop-off points.',
            },
          ],
        },
      ],
    },
    {
      title: 'Docker & Cloud Deployment Essentials',
      shortDescription:
        'Containerize Node.js and MongoDB apps with Docker Compose and ship confidently to production.',
      description:
        'Learn practical containerization and deployment workflows tailored for full-stack developers. Package your Express and MongoDB apps cleanly, manage secrets safely, and run health checks.',
      thumbnail: '/images/course-cloud.svg',
      category: 'Cloud & DevOps',
      skillLevel: 'Advanced',
      learningOutcomes: [
        'Write lean multi-stage Dockerfiles for Node.js services',
        'Orchestrate local app + MongoDB stacks with Docker Compose',
        'Implement health checks and zero-downtime restarts',
      ],
      requirements: ['Basic command line comfort', 'Familiarity with Node.js apps'],
      subscriptionPrice: 29,
      billingPeriod: 'monthly',
      status: 'Published',
      isFeatured: false,
      createdBy: creatorAlex._id,
      sections: [
        {
          title: 'Container Fundamentals',
          order: 1,
          lessons: [
            {
              title: 'Why Containers Solve "Works on My Machine"',
              order: 1,
              durationMinutes: 11,
              isFreePreview: true,
              contentType: 'text',
              textContent:
                'Free preview: Understand images, layers, and container isolation with real Node.js examples.',
            },
            {
              title: 'Multi-Container App + MongoDB Compose Setup',
              order: 2,
              durationMinutes: 20,
              isFreePreview: false,
              contentType: 'text',
              textContent:
                'Subscriber lesson: Configure persistent MongoDB volumes, internal networks, and environment variable injection.',
            },
          ],
        },
      ],
    },
  ]);

  const [nodeCourse, uiCourse, dataCourse] = courses;

  console.log('Creating sample subscriptions, progress, reviews, and report...');
  const now = new Date();
  await Subscription.create([
    {
      user: learner._id,
      course: nodeCourse._id,
      status: 'active',
      startDate: now,
      nextBillingDate: calculateNextBillingDate(now, nodeCourse.billingPeriod),
      paymentProvider: 'mock',
      providerSessionId: 'mock_seed_session_01',
      amountPaid: nodeCourse.subscriptionPrice,
      billingPeriod: nodeCourse.billingPeriod,
    },
    {
      user: learnerTwo._id,
      course: nodeCourse._id,
      status: 'active',
      startDate: now,
      nextBillingDate: calculateNextBillingDate(now, nodeCourse.billingPeriod),
      paymentProvider: 'mock',
      providerSessionId: 'mock_seed_session_02',
      amountPaid: nodeCourse.subscriptionPrice,
      billingPeriod: nodeCourse.billingPeriod,
    },
    {
      user: learnerTwo._id,
      course: uiCourse._id,
      status: 'active',
      startDate: now,
      nextBillingDate: calculateNextBillingDate(now, uiCourse.billingPeriod),
      paymentProvider: 'mock',
      providerSessionId: 'mock_seed_session_03',
      amountPaid: uiCourse.subscriptionPrice,
      billingPeriod: uiCourse.billingPeriod,
    },
  ]);

  // Mark first 2 lessons of Node course completed for demo learner
  const firstTwoLessons = nodeCourse.sections[0].lessons.slice(0, 2);
  await LessonProgress.create(
    firstTwoLessons.map((lesson) => ({
      user: learner._id,
      course: nodeCourse._id,
      lessonId: lesson._id,
      completed: true,
      completedAt: now,
    }))
  );

  // Sample reviews
  await Review.create([
    {
      user: learner._id,
      course: nodeCourse._id,
      rating: 5,
      reviewText:
        'Super clear explanation of JWT middleware and server-side content gating. I built my own API right after section 1!',
    },
    {
      user: learnerTwo._id,
      course: nodeCourse._id,
      rating: 4,
      reviewText:
        'Practical structure and realistic Mongoose models without unnecessary boilerplate.',
    },
    {
      user: learnerTwo._id,
      course: uiCourse._id,
      rating: 5,
      reviewText:
        'Loved the Bootstrap 5 layout tips and clean empty-state patterns.',
    },
  ]);

  // Sample report for Admin review demo
  await Report.create({
    course: dataCourse._id,
    reportedBy: learner._id,
    reason: 'Other',
    details: 'Sample report for Admin Dashboard demonstration: please verify external dataset links.',
    status: 'pending',
  });

  for (const c of courses) {
    await recalculateCourseStats(c._id);
  }

  console.log('\nSeed completed successfully!');
  console.log('Demo Accounts:');
  console.log('  Learner : learner@skillconnect.dev / Password123!');
  console.log('  Creator : alex@skillconnect.dev    / Password123!');
  console.log('  Creator2: maya@skillconnect.dev    / Password123!');
  console.log('  Admin   : admin@skillconnect.dev   / Admin123!');

  await mongoose.disconnect();
}

seedDatabase().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
