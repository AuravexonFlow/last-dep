export const mockSchool = (slug: string) => ({
  slug,
  name: slug.split('-').map(s=>s[0]?.toUpperCase()+s.slice(1)).join(' '),
  hero_image_url: '/school-placeholder.svg',
});

export function deterministicProgress(i:number){
  return ((i * 37) % 90) + 5; // deterministic, varied values
}

export type MockEventStatus = 'PENDING' | 'VP_APPROVED' | 'FINALIZED'

const MOCK_EVENT_BASE_TIME = Date.UTC(2026, 0, 15, 12, 0, 0)

export function eventScoreForStatus(status?: string) {
  if (status === 'FINALIZED') return 100
  if (status === 'VP_APPROVED') return 66
  return 0
}

export function eventCompletionForStatus(status?: string) {
  if (status === 'FINALIZED') return 100
  if (status === 'VP_APPROVED') return 66
  return 0
}

// Define a small hierarchy of perspectives for demo purposes.
// Official SQS hierarchy (top-level perspectives + criteria/sub-criteria)
export const mockPerspectives = [
  { id: 1, code: '1', title: '1 - Student Achievements (ශිෂ්‍ය සාධනය)', image: '/persp-1.svg', progress: deterministicProgress(1) },
  { id: 2, code: '1.1', parentId: 1, title: 'Primary Section (ප්‍රාථමික අංශය)', image: '/persp-2.svg', progress: deterministicProgress(2) },
  { id: 3, code: '1.1.1', parentId: 2, title: 'Reaching Curriculum Objectives (ප්‍රාථමික)', image: '/persp-3.svg', progress: deterministicProgress(3) },
  { id: 4, code: '1.1.1.1', parentId: 3, title: 'Reaching 40 skills in Stage 1', image: '/persp-4.svg', progress: deterministicProgress(4) },
  { id: 5, code: '1.1.1.2', parentId: 3, title: 'Reaching 52 skills in Stage 2', image: '/persp-5.svg', progress: deterministicProgress(5) },
  { id: 6, code: '1.1.1.3', parentId: 3, title: 'Reaching 55 skills in Stage 3', image: '/persp-6.svg', progress: deterministicProgress(6) },
  { id: 7, code: '1.1.2', parentId: 2, title: 'National Exam Results (Grade 5 Scholarship)', image: '/persp-7.svg', progress: deterministicProgress(7) },
  { id: 8, code: '1.2', parentId: 1, title: 'Secondary Section (ද්විතීයික අංශය)', image: '/persp-8.svg', progress: deterministicProgress(8) },
  { id: 9, code: '1.2.1', parentId: 8, title: 'National Level Exam Results (O/L and A/L)', image: '/persp-1.svg', progress: deterministicProgress(9) },
  { id: 79, code: '1.2.1.1', parentId: 9, title: 'Percentage qualifying for A/L from G.C.E. O/L Examination', image: '/persp-2.svg', progress: deterministicProgress(79) },
  { id: 80, code: '1.2.1.2', parentId: 9, title: 'Percentage qualifying for University Entrance in A/L - Arts Stream', image: '/persp-3.svg', progress: deterministicProgress(80) },
  { id: 81, code: '1.2.1.3', parentId: 9, title: 'Percentage qualifying for University Entrance in A/L - Commerce Stream', image: '/persp-4.svg', progress: deterministicProgress(81) },
  { id: 82, code: '1.2.1.4', parentId: 9, title: 'Percentage qualifying for University Entrance in A/L - Science Stream', image: '/persp-5.svg', progress: deterministicProgress(82) },
  { id: 83, code: '1.2.1.5', parentId: 9, title: 'Percentage qualifying for University Entrance in A/L - Maths Stream', image: '/persp-6.svg', progress: deterministicProgress(83) },
  { id: 84, code: '1.2.1.6', parentId: 9, title: 'Percentage qualifying for University Entrance in A/L - Technology Stream', image: '/persp-7.svg', progress: deterministicProgress(84) },
  { id: 10, code: '1.2.2', parentId: 8, title: 'Progress in Term Test Marks (Grades 6–13)', image: '/persp-2.svg', progress: deterministicProgress(10) },
  { id: 11, code: '1.2.3', parentId: 8, title: 'Progress in School-Based Assessments (SBA)', image: '/persp-3.svg', progress: deterministicProgress(11) },
  { id: 12, code: '1.2.4', parentId: 8, title: 'Analysis of Achievement Levels & Record Keeping', image: '/persp-4.svg', progress: deterministicProgress(12) },

  // 2. Learning, Teaching & Evaluation
  { id: 13, code: '2', title: '2 - Learning, Teaching & Evaluation (ඉගෙනුම, ඉගැන්වීම හා ඇගයීම)', image: '/persp-5.svg', progress: deterministicProgress(13) },
  { id: 14, code: '2.1', parentId: 13, title: 'Lesson Planning and Introduction', image: '/persp-6.svg', progress: deterministicProgress(14) },
  { id: 15, code: '2.1.1', parentId: 14, title: 'Daily/Weekly notes approval', image: '/persp-7.svg', progress: deterministicProgress(15) },
  { id: 16, code: '2.1.2', parentId: 14, title: 'Clarity of objectives/competencies', image: '/persp-8.svg', progress: deterministicProgress(16) },
  { id: 17, code: '2.2', parentId: 13, title: 'Quality of Lesson Development', image: '/persp-1.svg', progress: deterministicProgress(17) },
  { id: 18, code: '2.2.1', parentId: 17, title: 'Step-by-step progress per plan', image: '/persp-2.svg', progress: deterministicProgress(18) },
  { id: 19, code: '2.2.3', parentId: 17, title: 'Encouraging logical student thinking', image: '/persp-3.svg', progress: deterministicProgress(19) },
  { id: 20, code: '2.2.5', parentId: 17, title: 'Time management & student response', image: '/persp-4.svg', progress: deterministicProgress(20) },
  { id: 21, code: '2.3', parentId: 13, title: 'Evaluation', image: '/persp-5.svg', progress: deterministicProgress(21) },
  { id: 22, code: '2.3.2', parentId: 21, title: 'Summarizing at lesson end', image: '/persp-6.svg', progress: deterministicProgress(22) },
  { id: 23, code: '2.3.4', parentId: 21, title: 'Providing feedback and Feed-forward', image: '/persp-7.svg', progress: deterministicProgress(23) },
  { id: 24, code: '2.4', parentId: 13, title: 'Individual Responsibility & Personality', image: '/persp-8.svg', progress: deterministicProgress(24) },
  { id: 25, code: '2.4.2', parentId: 24, title: 'Minimum leave/work coverage', image: '/persp-1.svg', progress: deterministicProgress(25) },
  { id: 26, code: '2.4.7', parentId: 24, title: 'Checking exercise accuracy', image: '/persp-2.svg', progress: deterministicProgress(26) },

  // 3. Formal Curricular Management
  { id: 27, code: '3', title: '3 - Formal Curricular Management (විධිමත් විෂයමාලා කළමනාකරණය)', image: '/persp-3.svg', progress: deterministicProgress(27) },
  { id: 28, code: '3.1', parentId: 27, title: 'Planning for National Education Goals', image: '/persp-4.svg', progress: deterministicProgress(28) },
  { id: 29, code: '3.2', parentId: 27, title: 'Primary Learning Process Execution', image: '/persp-5.svg', progress: deterministicProgress(29) },
  { id: 30, code: '3.3', parentId: 27, title: 'Essential Learning Skills & Assessment', image: '/persp-6.svg', progress: deterministicProgress(30) },
  { id: 31, code: '3.4', parentId: 27, title: 'Physical Resources for Learning Environment', image: '/persp-7.svg', progress: deterministicProgress(31) },
  { id: 32, code: '3.5', parentId: 27, title: 'Facilities for Special Needs Children', image: '/persp-8.svg', progress: deterministicProgress(32) },
  { id: 33, code: '3.6', parentId: 27, title: 'Teacher Guides & Textbook Distribution', image: '/persp-1.svg', progress: deterministicProgress(33) },
  { id: 34, code: '3.7', parentId: 27, title: 'Classroom Record Books Maintenance', image: '/persp-2.svg', progress: deterministicProgress(34) },
  { id: 35, code: '3.8', parentId: 27, title: 'Projects for Skill Development', image: '/persp-3.svg', progress: deterministicProgress(35) },

  // 4. Co-curricular Activities
  { id: 36, code: '4', title: '4 - Co-curricular Activities (විෂය සමගාමී කටයුතු)', image: '/persp-4.svg', progress: deterministicProgress(36) },
  { id: 37, code: '4.1', parentId: 36, title: 'Formal Co-curricular Planning', image: '/persp-5.svg', progress: deterministicProgress(37) },
  { id: 38, code: '4.2', parentId: 36, title: 'Primary Co-curricular Programs', image: '/persp-6.svg', progress: deterministicProgress(38) },
  { id: 39, code: '4.3', parentId: 36, title: 'Opportunities for Physical Growth/Sports', image: '/persp-7.svg', progress: deterministicProgress(39) },
  { id: 40, code: '4.4', parentId: 36, title: 'Personality & Creativity Development', image: '/persp-8.svg', progress: deterministicProgress(40) },
  { id: 41, code: '4.4.3', parentId: 40, title: 'Scouting, Red Cross, Cadets, etc.', image: '/persp-1.svg', progress: deterministicProgress(41) },
  { id: 42, code: '4.5', parentId: 36, title: 'Ethics and Values Development', image: '/persp-2.svg', progress: deterministicProgress(42) },

  // 5. Student Welfare
  { id: 43, code: '5', title: '5 - Student Welfare (ශිෂ්‍ය සුභසාධනය)', image: '/persp-3.svg', progress: deterministicProgress(43) },
  { id: 44, code: '5.1', parentId: 43, title: 'Counseling & Guidance Process', image: '/persp-4.svg', progress: deterministicProgress(44) },
  { id: 45, code: '5.2', parentId: 43, title: 'Student Attendance Monitoring', image: '/persp-5.svg', progress: deterministicProgress(45) },
  { id: 46, code: '5.3', parentId: 43, title: 'Vocational Guidance (Career)', image: '/persp-6.svg', progress: deterministicProgress(46) },
  { id: 47, code: '5.4', parentId: 43, title: 'Relief for Socio-economic Issues', image: '/persp-7.svg', progress: deterministicProgress(47) },
  { id: 48, code: '5.5', parentId: 43, title: 'Health and Nutrition Status', image: '/persp-8.svg', progress: deterministicProgress(48) },
  { id: 49, code: '5.6', parentId: 43, title: 'Student Sanitation (Toilets/Waste)', image: '/persp-1.svg', progress: deterministicProgress(49) },
  { id: 50, code: '5.7', parentId: 43, title: 'Child Protection & Safety', image: '/persp-2.svg', progress: deterministicProgress(50) },
  { id: 51, code: '5.8', parentId: 43, title: 'Canteen Management', image: '/persp-3.svg', progress: deterministicProgress(51) },
  { id: 52, code: '5.9', parentId: 43, title: 'Disaster Management', image: '/persp-4.svg', progress: deterministicProgress(52) },

  // 6. Leadership & Management
  { id: 53, code: '6', title: '6 - Leadership & Management (නායකත්වය හා කළමනාකරණය)', image: '/persp-5.svg', progress: deterministicProgress(53) },
  { id: 54, code: '6.1', parentId: 53, title: 'Vision and Mission Implementation', image: '/persp-6.svg', progress: deterministicProgress(54) },
  { id: 55, code: '6.2', parentId: 53, title: '5-Year and Annual Strategic Planning', image: '/persp-7.svg', progress: deterministicProgress(55) },
  { id: 56, code: '6.4', parentId: 53, title: 'School Development Committees', image: '/persp-8.svg', progress: deterministicProgress(56) },
  { id: 57, code: '6.7', parentId: 53, title: 'Financial Management', image: '/persp-1.svg', progress: deterministicProgress(57) },
  { id: 58, code: '6.8', parentId: 53, title: 'Internal & External Evaluations', image: '/persp-2.svg', progress: deterministicProgress(58) },
  { id: 59, code: '6.12', parentId: 53, title: 'Staff Professional Development (SBTD)', image: '/persp-3.svg', progress: deterministicProgress(59) },
  { id: 60, code: '6.13', parentId: 53, title: 'Education Management Information System (EMIS)', image: '/persp-4.svg', progress: deterministicProgress(60) },
  { id: 61, code: '6.14', parentId: 53, title: 'Maintaining Discipline', image: '/persp-5.svg', progress: deterministicProgress(61) },
  { id: 62, code: '6.16', parentId: 53, title: 'File & Document Maintenance', image: '/persp-6.svg', progress: deterministicProgress(62) },

  // 7. Physical Resource Management
  { id: 63, code: '7', title: '7 - Physical Resource Management (භෞතික සම්පත් කළමනාකරණය)', image: '/persp-7.svg', progress: deterministicProgress(63) },
  { id: 64, code: '7.1', parentId: 63, title: 'School Grounds and Map', image: '/persp-8.svg', progress: deterministicProgress(64) },
  { id: 65, code: '7.2', parentId: 63, title: 'Building and Infrastructure', image: '/persp-1.svg', progress: deterministicProgress(65) },
  { id: 66, code: '7.3', parentId: 63, title: 'Furniture & Equipment Maintenance', image: '/persp-2.svg', progress: deterministicProgress(66) },
  { id: 67, code: '7.4', parentId: 63, title: 'Inventory & Stock Book Management', image: '/persp-3.svg', progress: deterministicProgress(67) },
  { id: 68, code: '7.5', parentId: 63, title: 'Laboratory Facilities', image: '/persp-4.svg', progress: deterministicProgress(68) },
  { id: 69, code: '7.6', parentId: 63, title: 'Library Management & Development', image: '/persp-5.svg', progress: deterministicProgress(69) },
  { id: 70, code: '7.7', parentId: 63, title: 'IT/Computer Facility Usage', image: '/persp-6.svg', progress: deterministicProgress(70) },
  { id: 71, code: '7.8', parentId: 63, title: 'Practical Subject Units (Home Sci/Agri/etc.)', image: '/persp-7.svg', progress: deterministicProgress(71) },

  // 8. School & Community
  { id: 72, code: '8', title: '8 - School & Community (පාසල හා ප්‍රජාව)', image: '/persp-8.svg', progress: deterministicProgress(72) },
  { id: 73, code: '8.1', parentId: 72, title: 'Parental Participation in Development', image: '/persp-1.svg', progress: deterministicProgress(73) },
  { id: 74, code: '8.1.1', parentId: 73, title: 'Establishing Class Circles (පන්ති කව)', image: '/persp-2.svg', progress: deterministicProgress(74) },
  { id: 75, code: '8.2', parentId: 72, title: 'Community Contribution for School Activities', image: '/persp-3.svg', progress: deterministicProgress(75) },
  { id: 76, code: '8.3', parentId: 72, title: 'School Development Society (SDS) Efficiency', image: '/persp-4.svg', progress: deterministicProgress(76) },
  { id: 77, code: '8.4', parentId: 72, title: 'Daily Information & Communication', image: '/persp-5.svg', progress: deterministicProgress(77) },
  { id: 78, code: '8.5', parentId: 72, title: 'Contributions to Community Development', image: '/persp-6.svg', progress: deterministicProgress(78) },
  { id: 85, code: '1.1.2.1', parentId: 7, title: 'Percentage of students scoring over 70 marks in Grade 5 Scholarship Examination', image: '/persp-5.svg', progress: deterministicProgress(85) },
  { id: 86, code: '1.2.2.1', parentId: 10, title: 'Sinhala/Tamil (First Language)', image: '/persp-6.svg', progress: deterministicProgress(86) },
  { id: 87, code: '1.2.2.2', parentId: 10, title: 'Mathematics', image: '/persp-7.svg', progress: deterministicProgress(87) },
  { id: 88, code: '1.2.2.3', parentId: 10, title: 'Science', image: '/persp-8.svg', progress: deterministicProgress(88) },
  { id: 89, code: '1.2.2.4', parentId: 10, title: 'English', image: '/persp-1.svg', progress: deterministicProgress(89) },
  { id: 90, code: '1.2.2.5', parentId: 10, title: 'History', image: '/persp-2.svg', progress: deterministicProgress(90) },
  { id: 91, code: '1.2.2.6', parentId: 10, title: 'Religion', image: '/persp-3.svg', progress: deterministicProgress(91) },
  { id: 92, code: '1.2.2.7', parentId: 10, title: 'Other Subjects of grade 6-9', image: '/persp-4.svg', progress: deterministicProgress(92) },
  { id: 93, code: '1.2.2.8', parentId: 10, title: 'Aesthetic Subjects', image: '/persp-5.svg', progress: deterministicProgress(93) },
  { id: 94, code: '1.2.2.9', parentId: 10, title: 'Optional Subjects (Category 1)', image: '/persp-6.svg', progress: deterministicProgress(94) },
  { id: 95, code: '1.2.2.10', parentId: 10, title: 'Optional Subjects (Category 3)', image: '/persp-7.svg', progress: deterministicProgress(95) },
  { id: 96, code: '1.2.2.11', parentId: 10, title: 'Arts Stream (Grade 12-13)', image: '/persp-8.svg', progress: deterministicProgress(96) },
  { id: 97, code: '1.2.2.12', parentId: 10, title: 'Commerce Stream (Grade 12-13)', image: '/persp-1.svg', progress: deterministicProgress(97) },
  { id: 98, code: '1.2.2.13', parentId: 10, title: 'Science Stream (Grade 12-13)', image: '/persp-2.svg', progress: deterministicProgress(98) },
  { id: 99, code: '1.2.2.14', parentId: 10, title: 'Mathematics Stream (Grade 12-13)', image: '/persp-3.svg', progress: deterministicProgress(99) },
  { id: 100, code: '1.2.2.15', parentId: 10, title: 'Technology Stream (Grade 12-13)', image: '/persp-4.svg', progress: deterministicProgress(100) },
  { id: 101, code: '1.2.3.1', parentId: 11, title: 'Grades 6-9', image: '/persp-5.svg', progress: deterministicProgress(101) },
  { id: 102, code: '1.2.3.2', parentId: 11, title: 'Grades 10-11', image: '/persp-6.svg', progress: deterministicProgress(102) },
  { id: 103, code: '1.2.3.3', parentId: 11, title: 'Grades 12-13', image: '/persp-7.svg', progress: deterministicProgress(103) },
  { id: 104, code: '1.2.4.1', parentId: 12, title: 'Analyzing and keeping records of SBA for Grades 6-9', image: '/persp-8.svg', progress: deterministicProgress(104) },
  { id: 105, code: '1.2.4.2', parentId: 12, title: 'Analyzing and keeping records of SBA for Grades 10-11', image: '/persp-1.svg', progress: deterministicProgress(105) },
  { id: 106, code: '1.2.4.3', parentId: 12, title: 'Analyzing and keeping records of SBA for Grades 12-13', image: '/persp-2.svg', progress: deterministicProgress(106) },
  { id: 107, code: '1.2.4.4', parentId: 12, title: 'Term test marks entered and certified by Principal for all classes', image: '/persp-3.svg', progress: deterministicProgress(107) },
  { id: 108, code: '1.2.4.5', parentId: 12, title: 'Analyzing term test marks and feedback programs for Grades 6-9', image: '/persp-4.svg', progress: deterministicProgress(108) },
  { id: 109, code: '1.2.4.6', parentId: 12, title: 'Analyzing term test marks and feedback programs for Grades 10-11', image: '/persp-5.svg', progress: deterministicProgress(109) },
  { id: 110, code: '1.2.4.7', parentId: 12, title: 'Analyzing term test marks and feedback programs for Grades 12-13', image: '/persp-6.svg', progress: deterministicProgress(110) },
  { id: 111, code: '2.1.3', parentId: 14, title: 'Accuracy and adequacy of the subject content', image: '/persp-7.svg', progress: deterministicProgress(111) },
  { id: 112, code: '2.1.4', parentId: 14, title: 'Inclusion of various strategies and teaching methods', image: '/persp-8.svg', progress: deterministicProgress(112) },
  { id: 113, code: '2.1.5', parentId: 14, title: 'Paying attention to suitable teaching aids and enjoyable learning opportunities', image: '/persp-1.svg', progress: deterministicProgress(113) },
  { id: 114, code: '2.1.6', parentId: 14, title: 'Presence of a pleasant learning environment and displaying resources', image: '/persp-2.svg', progress: deterministicProgress(114) },
  { id: 115, code: '2.1.7', parentId: 14, title: 'Paying attention to learning opportunities for real life experiences', image: '/persp-3.svg', progress: deterministicProgress(115) },
  { id: 116, code: '2.1.8', parentId: 14, title: 'Preparation of a teaching-learning process based on activities', image: '/persp-4.svg', progress: deterministicProgress(116) },
  { id: 117, code: '2.1.9', parentId: 14, title: 'Starting the lesson in an attractive manner', image: '/persp-5.svg', progress: deterministicProgress(117) },
  { id: 118, code: '2.2.2', parentId: 17, title: 'Maximum use of assessments, activities, resources and teaching aids', image: '/persp-6.svg', progress: deterministicProgress(118) },
  { id: 119, code: '2.2.4', parentId: 17, title: 'Using examples, questions and assignments for different knowledge levels', image: '/persp-7.svg', progress: deterministicProgress(119) },
  { id: 120, code: '2.2.6', parentId: 17, title: 'Guiding students to learn as a group with effective interrelations', image: '/persp-8.svg', progress: deterministicProgress(120) },
  { id: 121, code: '2.2.7', parentId: 17, title: 'Guiding students to do activities and develop creativity and skills', image: '/persp-1.svg', progress: deterministicProgress(121) },
  { id: 122, code: '2.2.8', parentId: 17, title: 'Guiding students for self-directed learning and providing assistance', image: '/persp-2.svg', progress: deterministicProgress(122) },
  { id: 123, code: '2.2.9', parentId: 17, title: 'Arranging the lesson to give students real life experiences', image: '/persp-3.svg', progress: deterministicProgress(123) },
  { id: 124, code: '2.3.1', parentId: 21, title: 'Providing opportunities to students to present findings, appreciate and correct', image: '/persp-4.svg', progress: deterministicProgress(124) },
  { id: 125, code: '2.3.3', parentId: 21, title: 'Using suitable assessment tools and understanding strengths and development needs', image: '/persp-5.svg', progress: deterministicProgress(125) },
  { id: 126, code: '2.4.1', parentId: 24, title: 'Keeping proper inter-personal relationship with students and staff', image: '/persp-6.svg', progress: deterministicProgress(126) },
  { id: 127, code: '2.4.3', parentId: 24, title: 'Arriving at school and classroom on time and maintaining records', image: '/persp-7.svg', progress: deterministicProgress(127) },
  { id: 128, code: '2.4.4', parentId: 24, title: 'Demonstrating a proper personality and self-reliance', image: '/persp-8.svg', progress: deterministicProgress(128) },
  { id: 129, code: '2.4.5', parentId: 24, title: 'Completing assessment/SBA properly, analyzing and implementing remedial programmes', image: '/persp-1.svg', progress: deterministicProgress(129) },
  { id: 130, code: '2.4.6', parentId: 24, title: 'Working to achieve the targets of the syllabus during the relevant time period', image: '/persp-2.svg', progress: deterministicProgress(130) },
  { id: 131, code: '2.4.8', parentId: 24, title: 'Participating in training programmes and keeping professional knowledge up-to-date', image: '/persp-3.svg', progress: deterministicProgress(131) },
  { id: 132, code: '3.1.1', parentId: 28, title: 'Displaying national educational goals and basic competencies', image: '/persp-4.svg', progress: deterministicProgress(132) },
  { id: 133, code: '3.1.2', parentId: 28, title: 'Preparation and implementation of the annual curriculum plan', image: '/persp-5.svg', progress: deterministicProgress(133) },
  { id: 134, code: '3.2.1', parentId: 29, title: 'Assigning the responsibility of one key stage to a particular teacher', image: '/persp-6.svg', progress: deterministicProgress(134) },
  { id: 135, code: '3.2.2', parentId: 29, title: 'Providing maximum opportunities for planned activities, play area and class work', image: '/persp-7.svg', progress: deterministicProgress(135) },
  { id: 136, code: '3.2.3', parentId: 29, title: 'Working to confirm pre-language and basic mathematical concepts', image: '/persp-8.svg', progress: deterministicProgress(136) },
  { id: 137, code: '3.3.1', parentId: 30, title: 'Implementation of programme to identify strengths/weaknesses of students entering Grades 1 and 3', image: '/persp-1.svg', progress: deterministicProgress(137) },
  { id: 138, code: '3.3.2', parentId: 30, title: 'Planning the teaching-learning process through findings of student identification programme', image: '/persp-2.svg', progress: deterministicProgress(138) },
  { id: 139, code: '3.3.3', parentId: 30, title: 'Implementation of projects/feedback activities based on assessment findings', image: '/persp-3.svg', progress: deterministicProgress(139) },
  { id: 140, code: '3.3.4', parentId: 30, title: 'Making teachers aware of assessment information from one stage to another', image: '/persp-4.svg', progress: deterministicProgress(140) },
  { id: 141, code: '3.4.1', parentId: 31, title: 'Maintenance of space for wall paper and creation boards', image: '/persp-5.svg', progress: deterministicProgress(141) },
  { id: 142, code: '3.4.2', parentId: 31, title: 'Protection and safety of equipment and facilities of classrooms', image: '/persp-6.svg', progress: deterministicProgress(142) },
  { id: 143, code: '3.4.3', parentId: 31, title: 'Planning specific places in the classroom for various activities', image: '/persp-7.svg', progress: deterministicProgress(143) },
  { id: 144, code: '3.5.1', parentId: 32, title: 'Identification of children with special educational needs', image: '/persp-8.svg', progress: deterministicProgress(144) },
  { id: 145, code: '3.5.2', parentId: 32, title: 'Adjusting the teaching-learning process for inclusive education', image: '/persp-1.svg', progress: deterministicProgress(145) },
  { id: 146, code: '3.5.3', parentId: 32, title: 'Maintaining special education unit with necessary facilities', image: '/persp-2.svg', progress: deterministicProgress(146) },
  { id: 147, code: '3.6.1', parentId: 33, title: 'Responsibility regarding textbooks, syllabi and teacher instructional manuals', image: '/persp-3.svg', progress: deterministicProgress(147) },
  { id: 148, code: '3.6.2', parentId: 33, title: 'Recording, storing, distributing and taking back textbooks and manuals', image: '/persp-4.svg', progress: deterministicProgress(148) },
  { id: 149, code: '3.7.1', parentId: 34, title: 'Basic information in class record books completed accurately', image: '/persp-5.svg', progress: deterministicProgress(149) },
  { id: 150, code: '3.7.2', parentId: 34, title: 'Lessons taught recorded immediately after the lesson', image: '/persp-6.svg', progress: deterministicProgress(150) },
  { id: 151, code: '3.7.3', parentId: 34, title: 'Summary reports prepared daily, weekly and termly', image: '/persp-7.svg', progress: deterministicProgress(151) },
  { id: 152, code: '3.7.4', parentId: 34, title: 'Implementation of suitable programmes to cover duties of absent teacher', image: '/persp-8.svg', progress: deterministicProgress(152) },
  { id: 153, code: '3.8.1', parentId: 35, title: 'Planning and implementation of projects for developing student competencies', image: '/persp-1.svg', progress: deterministicProgress(153) },
  { id: 154, code: '3.8.2', parentId: 35, title: 'Organizing projects involving all students from grade 6 to 11', image: '/persp-2.svg', progress: deterministicProgress(154) },
  { id: 155, code: '3.8.3', parentId: 35, title: 'Getting GCE A/L students involved in doing various projects', image: '/persp-3.svg', progress: deterministicProgress(155) },
  { id: 156, code: '3.8.4', parentId: 35, title: 'Implementation of different programmes based on current requirements', image: '/persp-4.svg', progress: deterministicProgress(156) },
  { id: 157, code: '4.1.1', parentId: 37, title: 'Preparation and implementation of annual plan and calendar for co-curricular activities', image: '/persp-5.svg', progress: deterministicProgress(157) },
  { id: 158, code: '4.1.2', parentId: 37, title: 'Assigning responsibilities to teachers for extra educational programmes', image: '/persp-6.svg', progress: deterministicProgress(158) },
  { id: 159, code: '4.2.1', parentId: 38, title: 'Preparation of a plan for co-curricular activities in the primary section', image: '/persp-7.svg', progress: deterministicProgress(159) },
  { id: 160, code: '4.2.2', parentId: 38, title: 'Implementation and monitoring of co-curricular activities in primary section', image: '/persp-8.svg', progress: deterministicProgress(160) },
  { id: 161, code: '4.2.3', parentId: 38, title: 'Implementation of physical fitness programmes for each key stage', image: '/persp-1.svg', progress: deterministicProgress(161) },
  { id: 162, code: '4.2.4', parentId: 38, title: 'Implementation of optional programmes for the third key stage', image: '/persp-2.svg', progress: deterministicProgress(162) },
  { id: 163, code: '4.3.1', parentId: 39, title: 'Utilizing transparent selection methodology for sports activities', image: '/persp-3.svg', progress: deterministicProgress(163) },
  { id: 164, code: '4.3.2', parentId: 39, title: 'Examining physical fitness before allowing participation in competitions', image: '/persp-4.svg', progress: deterministicProgress(164) },
  { id: 165, code: '4.4.1', parentId: 40, title: 'Competitions, aesthetic programmes, debates and language workshops', image: '/persp-5.svg', progress: deterministicProgress(165) },
  { id: 166, code: '4.4.2', parentId: 40, title: 'Implementing different clubs and societies for creative opportunities', image: '/persp-6.svg', progress: deterministicProgress(166) },
  { id: 167, code: '4.4.4', parentId: 40, title: 'Maintaining updated records of programmes and special victories', image: '/persp-7.svg', progress: deterministicProgress(167) },
  { id: 168, code: '4.5.1', parentId: 42, title: 'Implementation of programmes to develop code of ethics, religious values and wellbeing', image: '/persp-8.svg', progress: deterministicProgress(168) },
  { id: 169, code: '4.5.2', parentId: 42, title: 'Implementation of programmes to promote national integrity and leadership', image: '/persp-1.svg', progress: deterministicProgress(169) },
  { id: 170, code: '5.1.1', parentId: 44, title: 'Assigning responsibilities for guidance and counselling', image: '/persp-2.svg', progress: deterministicProgress(170) },
  { id: 171, code: '5.1.2', parentId: 44, title: 'Clear methodology to identify problems and allocate suitable place and time', image: '/persp-3.svg', progress: deterministicProgress(171) },
  { id: 172, code: '5.1.3', parentId: 44, title: 'Appropriate actions to resolve problems and detailed confidential records', image: '/persp-4.svg', progress: deterministicProgress(172) },
  { id: 173, code: '5.2.1', parentId: 45, title: 'Identifying reasons for late attendance and strategies to prevent it', image: '/persp-5.svg', progress: deterministicProgress(173) },
  { id: 174, code: '5.2.2', parentId: 45, title: 'Awareness of transport modes and intervention in arrival/departure issues', image: '/persp-6.svg', progress: deterministicProgress(174) },
  { id: 175, code: '5.3.1', parentId: 46, title: 'Collection of information about vocational training courses and centres', image: '/persp-7.svg', progress: deterministicProgress(175) },
  { id: 176, code: '5.3.2', parentId: 46, title: 'Identifying interests and skills of secondary students for vocational guidance', image: '/persp-8.svg', progress: deterministicProgress(176) },
  { id: 177, code: '5.4.1', parentId: 47, title: 'Identifying students with socio-economic problems at classroom level', image: '/persp-1.svg', progress: deterministicProgress(177) },
  { id: 178, code: '5.4.2', parentId: 47, title: 'Getting support of donors and transparent methodology to distribute donations', image: '/persp-2.svg', progress: deterministicProgress(178) },
  { id: 179, code: '5.5.1', parentId: 48, title: 'Implementation of school health promotion programmes', image: '/persp-3.svg', progress: deterministicProgress(179) },
  { id: 180, code: '5.5.2', parentId: 48, title: 'Implementation of different nutritional programmes', image: '/persp-4.svg', progress: deterministicProgress(180) },
  { id: 181, code: '5.5.3', parentId: 48, title: 'Making students aware of dangers of drugs and tobacco', image: '/persp-5.svg', progress: deterministicProgress(181) },
  { id: 182, code: '5.6.1', parentId: 49, title: 'Availability of adequate fresh water and toilet facilities', image: '/persp-6.svg', progress: deterministicProgress(182) },
  { id: 183, code: '5.6.2', parentId: 49, title: 'Maintaining systematic procedure for garbage disposal and recycling', image: '/persp-7.svg', progress: deterministicProgress(183) },
  { id: 184, code: '5.6.3', parentId: 49, title: 'Taking steps to prevent epidemics and breeding of flies and mosquitoes', image: '/persp-8.svg', progress: deterministicProgress(184) },
  { id: 185, code: '5.7.1', parentId: 50, title: 'Availability of child protection programme and assigning coordinating teacher', image: '/persp-1.svg', progress: deterministicProgress(185) },
  { id: 186, code: '5.7.2', parentId: 50, title: 'Making school community aware of child abuse and empowering self-protection', image: '/persp-2.svg', progress: deterministicProgress(186) },
  { id: 187, code: '5.7.3', parentId: 50, title: 'Systematic maintenance of confidential records and getting professional assistance', image: '/persp-3.svg', progress: deterministicProgress(187) },
  { id: 188, code: '5.8.1', parentId: 51, title: 'Running school canteen according to circular and making community aware', image: '/persp-4.svg', progress: deterministicProgress(188) },
  { id: 189, code: '5.8.2', parentId: 51, title: 'Maintaining cleanliness in storing food and utensils and proper monitoring', image: '/persp-5.svg', progress: deterministicProgress(189) },
  { id: 190, code: '5.9.1', parentId: 52, title: 'Establishment of Disaster Management Committees and identifying possible disasters', image: '/persp-6.svg', progress: deterministicProgress(190) },
  { id: 191, code: '5.9.2', parentId: 52, title: 'Identifying strategies to minimize disasters and conducting rehearsals', image: '/persp-7.svg', progress: deterministicProgress(191) },
  { id: 192, code: '6.3', parentId: 53, title: 'Providing Effective Leadership', image: '/persp-8.svg', progress: deterministicProgress(192) },
  { id: 193, code: '6.5', parentId: 53, title: 'Productive Implementation of the Time Table', image: '/persp-1.svg', progress: deterministicProgress(193) },
  { id: 194, code: '6.6', parentId: 53, title: 'Starting and Ending of the School Day', image: '/persp-2.svg', progress: deterministicProgress(194) },
  { id: 195, code: '6.9', parentId: 53, title: 'Effective Maintenance of Students Registers', image: '/persp-3.svg', progress: deterministicProgress(195) },
  { id: 196, code: '6.10', parentId: 53, title: 'Effective Maintenance of Staff Attendance and Leave Records', image: '/persp-4.svg', progress: deterministicProgress(196) },
  { id: 197, code: '6.11', parentId: 53, title: 'Fulfillment of Human Resources and Systematic Monitoring', image: '/persp-5.svg', progress: deterministicProgress(197) },
  { id: 198, code: '6.15', parentId: 53, title: 'Performance of Academic and Non-Academic Staff', image: '/persp-6.svg', progress: deterministicProgress(198) },
  { id: 199, code: '6.1.1', parentId: 54, title: 'Vision and mission clearly prepared according to educational aims and displayed', image: '/persp-7.svg', progress: deterministicProgress(199) },
  { id: 200, code: '6.1.2', parentId: 54, title: 'Making entire school community aware of vision and mission', image: '/persp-8.svg', progress: deterministicProgress(200) },
  { id: 201, code: '6.2.1', parentId: 55, title: 'Plan has identified targets and correct strategies', image: '/persp-1.svg', progress: deterministicProgress(201) },
  { id: 202, code: '6.2.2', parentId: 55, title: 'Special attention to programmes and projects for teaching-learning process', image: '/persp-2.svg', progress: deterministicProgress(202) },
  { id: 203, code: '6.2.3', parentId: 55, title: 'Plan prepared according to partial development approach with estimates', image: '/persp-3.svg', progress: deterministicProgress(203) },
  { id: 204, code: '6.2.4', parentId: 55, title: 'Implementation plan and school calendar prepared with precise responsibilities', image: '/persp-4.svg', progress: deterministicProgress(204) },
  { id: 205, code: '6.2.5', parentId: 55, title: 'Implementing targeted programmes according to annual plan with monitoring', image: '/persp-5.svg', progress: deterministicProgress(205) },
  { id: 206, code: '6.3.1', parentId: 192, title: 'Everyone in school community possesses and accepts a good vision of leadership', image: '/persp-6.svg', progress: deterministicProgress(206) },
  { id: 207, code: '6.3.2', parentId: 192, title: 'School leaders promote participatory management pattern', image: '/persp-7.svg', progress: deterministicProgress(207) },
  { id: 208, code: '6.4.1', parentId: 56, title: 'School community made aware of development programmes', image: '/persp-8.svg', progress: deterministicProgress(208) },
  { id: 209, code: '6.4.2', parentId: 56, title: 'School development committees established and implemented', image: '/persp-1.svg', progress: deterministicProgress(209) },
  { id: 210, code: '6.4.3', parentId: 56, title: 'Programmes implemented productively with progress reports and feedback', image: '/persp-2.svg', progress: deterministicProgress(210) },
  { id: 211, code: '6.5.1', parentId: 193, title: 'Time table prepared for maximum use of teachers and resources', image: '/persp-3.svg', progress: deterministicProgress(211) },
  { id: 212, code: '6.5.2', parentId: 193, title: 'Implementation of regular and relief time tables properly monitored', image: '/persp-4.svg', progress: deterministicProgress(212) },
  { id: 213, code: '6.6.1', parentId: 194, title: 'Systematic programme maintained for starting and ending of school day', image: '/persp-5.svg', progress: deterministicProgress(213) },
  { id: 214, code: '6.6.2', parentId: 194, title: 'Morning health programme implemented consistently', image: '/persp-6.svg', progress: deterministicProgress(214) },
  { id: 215, code: '6.7.1', parentId: 57, title: 'Responsibilities entrusted to school implemented according to circulars', image: '/persp-7.svg', progress: deterministicProgress(215) },
  { id: 216, code: '6.7.2', parentId: 57, title: 'Updated files relevant to accounts maintained systematically', image: '/persp-8.svg', progress: deterministicProgress(216) },
  { id: 217, code: '6.7.3', parentId: 57, title: 'Close attention to annual programme of spending and allocating money', image: '/persp-1.svg', progress: deterministicProgress(217) },
  { id: 218, code: '6.7.4', parentId: 57, title: 'Monitoring activities carried out for all funds with transparency', image: '/persp-2.svg', progress: deterministicProgress(218) },
  { id: 219, code: '6.8.1', parentId: 58, title: 'Systematic plan for internal evaluation prepared and implemented', image: '/persp-3.svg', progress: deterministicProgress(219) },
  { id: 220, code: '6.8.2', parentId: 58, title: 'Internal and external evaluation data analyzed to identify strengths and weaknesses', image: '/persp-4.svg', progress: deterministicProgress(220) },
  { id: 221, code: '6.8.3', parentId: 58, title: 'Identified needs from self-evaluation form the development agenda', image: '/persp-5.svg', progress: deterministicProgress(221) },
  { id: 222, code: '6.8.4', parentId: 58, title: 'Standard arrangements followed for internal and external evaluation', image: '/persp-6.svg', progress: deterministicProgress(222) },
  { id: 223, code: '6.9.1', parentId: 195, title: 'School admission register maintained properly and daily attendance marked', image: '/persp-7.svg', progress: deterministicProgress(223) },
  { id: 224, code: '6.9.2', parentId: 195, title: 'Summaries maintained and analyzed to identify problems', image: '/persp-8.svg', progress: deterministicProgress(224) },
  { id: 225, code: '6.10.1', parentId: 196, title: 'Academic and non-academic attendance registers closed in due time', image: '/persp-1.svg', progress: deterministicProgress(225) },
  { id: 226, code: '6.10.2', parentId: 196, title: 'Leave obtained with prior approval and arrangements for covering duties', image: '/persp-2.svg', progress: deterministicProgress(226) },
  { id: 227, code: '6.10.3', parentId: 196, title: 'Staff attendance problems identified and remedial measures applied', image: '/persp-3.svg', progress: deterministicProgress(227) },
  { id: 228, code: '6.10.4', parentId: 196, title: 'Records of late attendance and short leave maintained', image: '/persp-4.svg', progress: deterministicProgress(228) },
  { id: 229, code: '6.11.1', parentId: 197, title: 'Requirements for academic and non-academic staff recorded', image: '/persp-5.svg', progress: deterministicProgress(229) },
  { id: 230, code: '6.11.2', parentId: 197, title: 'Expected duties of staff set out in writing and supervised', image: '/persp-6.svg', progress: deterministicProgress(230) },
  { id: 231, code: '6.12.1', parentId: 59, title: 'Programme for professional development of all staff in place', image: '/persp-7.svg', progress: deterministicProgress(231) },
  { id: 232, code: '6.12.2', parentId: 59, title: 'Professional development programmes implemented effectively', image: '/persp-8.svg', progress: deterministicProgress(232) },
  { id: 233, code: '6.12.3', parentId: 59, title: 'Opportunities for vocational and professional development programmes', image: '/persp-1.svg', progress: deterministicProgress(233) },
  { id: 234, code: '6.13.1', parentId: 60, title: 'Record of students, staff and physical resources maintained', image: '/persp-2.svg', progress: deterministicProgress(234) },
  { id: 235, code: '6.13.2', parentId: 60, title: 'Record of student achievement information held', image: '/persp-3.svg', progress: deterministicProgress(235) },
  { id: 236, code: '6.13.3', parentId: 60, title: 'Effective method of getting details, distributing and updating information', image: '/persp-4.svg', progress: deterministicProgress(236) },
  { id: 237, code: '6.14.1', parentId: 61, title: 'Implementing disciplinary boards and keeping records', image: '/persp-5.svg', progress: deterministicProgress(237) },
  { id: 238, code: '6.14.2', parentId: 61, title: 'School disciplinary code for students and staff', image: '/persp-6.svg', progress: deterministicProgress(238) },
  { id: 239, code: '6.15.1', parentId: 198, title: 'Performance assessments conducted for academic and non-academic staff', image: '/persp-7.svg', progress: deterministicProgress(239) },
  { id: 240, code: '6.15.2', parentId: 198, title: 'Performance problems and strengths identified with support for improvement', image: '/persp-8.svg', progress: deterministicProgress(240) },
  { id: 241, code: '6.16.1', parentId: 62, title: 'All files maintained according to office regulations', image: '/persp-1.svg', progress: deterministicProgress(241) },
  { id: 242, code: '6.16.2', parentId: 62, title: 'Necessary old files retained and unnecessary files removed', image: '/persp-2.svg', progress: deterministicProgress(242) },
  { id: 243, code: '6.16.3', parentId: 62, title: 'Systematic process for noting receipt of daily mail', image: '/persp-3.svg', progress: deterministicProgress(243) },
  { id: 244, code: '7.1.1', parentId: 64, title: 'Updated school map displayed and buildings clearly named', image: '/persp-4.svg', progress: deterministicProgress(244) },
  { id: 245, code: '7.1.2', parentId: 64, title: 'Programme to keep premises clean and preserve agricultural crops', image: '/persp-5.svg', progress: deterministicProgress(245) },
  { id: 246, code: '7.1.3', parentId: 64, title: 'Creative learning opportunities provided within school campus', image: '/persp-6.svg', progress: deterministicProgress(246) },
  { id: 247, code: '7.2.1', parentId: 65, title: 'Different sections reserved for different purposes', image: '/persp-7.svg', progress: deterministicProgress(247) },
  { id: 248, code: '7.2.2', parentId: 65, title: 'Classrooms maintained in attractive and clean manner', image: '/persp-8.svg', progress: deterministicProgress(248) },
  { id: 249, code: '7.2.3', parentId: 65, title: 'Electricity and water used very carefully and monitored', image: '/persp-1.svg', progress: deterministicProgress(249) },
  { id: 250, code: '7.2.4', parentId: 65, title: 'Maintenance of physical environment in office', image: '/persp-2.svg', progress: deterministicProgress(250) },
  { id: 251, code: '7.3.1', parentId: 66, title: 'Proper storage and repair facilities for broken furniture', image: '/persp-3.svg', progress: deterministicProgress(251) },
  { id: 252, code: '7.3.2', parentId: 66, title: 'Procedures for maintaining and repairing learning aids and equipment', image: '/persp-4.svg', progress: deterministicProgress(252) },
  { id: 253, code: '7.4.1', parentId: 67, title: 'Updating and maintaining main inventory and sub-inventories', image: '/persp-5.svg', progress: deterministicProgress(253) },
  { id: 254, code: '7.4.2', parentId: 67, title: 'Zonal education office made aware of board of surveys', image: '/persp-6.svg', progress: deterministicProgress(254) },
  { id: 255, code: '7.5.1', parentId: 68, title: 'Laboratories maintained in clean and attractive manner', image: '/persp-7.svg', progress: deterministicProgress(255) },
  { id: 256, code: '7.5.2', parentId: 68, title: 'All chemicals and equipment properly labeled and kept securely', image: '/persp-8.svg', progress: deterministicProgress(256) },
  { id: 257, code: '7.5.3', parentId: 68, title: 'Systematic timetable for use of laboratories covering all grades', image: '/persp-1.svg', progress: deterministicProgress(257) },
  { id: 258, code: '7.6.1', parentId: 69, title: 'Books, newspapers and magazines obtained and documented', image: '/persp-2.svg', progress: deterministicProgress(258) },
  { id: 259, code: '7.6.2', parentId: 69, title: 'Systematic timetable for use of library and record of use', image: '/persp-3.svg', progress: deterministicProgress(259) },
  { id: 260, code: '7.6.3', parentId: 69, title: 'School library developed as learning resource centre', image: '/persp-4.svg', progress: deterministicProgress(260) },
  { id: 261, code: '7.6.4', parentId: 69, title: 'Systematic way of lending books and maximizing use', image: '/persp-5.svg', progress: deterministicProgress(261) },
  { id: 262, code: '7.7.1', parentId: 70, title: 'Computer unit maintained as clean and tidy place', image: '/persp-6.svg', progress: deterministicProgress(262) },
  { id: 263, code: '7.7.2', parentId: 70, title: 'All computers marked with proper numbering and guidelines', image: '/persp-7.svg', progress: deterministicProgress(263) },
  { id: 264, code: '7.7.3', parentId: 70, title: 'Relevant documents held in information and communication centre', image: '/persp-8.svg', progress: deterministicProgress(264) },
  { id: 265, code: '7.7.4', parentId: 70, title: 'Learning-teaching process facilitated with internet access and software', image: '/persp-1.svg', progress: deterministicProgress(265) },
  { id: 266, code: '7.8.1', parentId: 71, title: 'Mathematics lab, Language lab, Home science unit and other special units', image: '/persp-2.svg', progress: deterministicProgress(266) },
  { id: 267, code: '7.8.2', parentId: 71, title: 'All units kept clean and safe with actions to develop them', image: '/persp-3.svg', progress: deterministicProgress(267) },
  { id: 268, code: '7.8.3', parentId: 71, title: 'Time tables prepared for maximum use of resource spaces', image: '/persp-4.svg', progress: deterministicProgress(268) },
  { id: 269, code: '7.8.4', parentId: 71, title: 'Maximum use and maintenance of other physical resources', image: '/persp-5.svg', progress: deterministicProgress(269) },
  { id: 270, code: '8.1.2', parentId: 73, title: 'Parents made aware of curriculum, new trends, projects and circulars', image: '/persp-6.svg', progress: deterministicProgress(270) },
  { id: 271, code: '8.1.3', parentId: 73, title: 'Parents made aware of each student\'s progress and encouraged for feedback', image: '/persp-7.svg', progress: deterministicProgress(271) },
  { id: 272, code: '8.2.1', parentId: 75, title: 'Identifying special occasions and attracting sponsorship from community', image: '/persp-8.svg', progress: deterministicProgress(272) },
  { id: 273, code: '8.2.2', parentId: 75, title: 'Maintaining records of past pupils and institutions for sponsorship', image: '/persp-1.svg', progress: deterministicProgress(273) },
  { id: 274, code: '8.3.1', parentId: 76, title: 'SDS meetings held on time with maximum participation', image: '/persp-2.svg', progress: deterministicProgress(274) },
  { id: 275, code: '8.3.2', parentId: 76, title: 'Updated records of memberships and minutes maintained', image: '/persp-3.svg', progress: deterministicProgress(275) },
  { id: 276, code: '8.3.3', parentId: 76, title: 'Decisions for school development implemented and progress reported', image: '/persp-4.svg', progress: deterministicProgress(276) },
  { id: 277, code: '8.4.1', parentId: 77, title: 'Effective use of different communication modes', image: '/persp-5.svg', progress: deterministicProgress(277) },
  { id: 278, code: '8.4.2', parentId: 77, title: 'Community made aware of special programmes and gathering ideas', image: '/persp-6.svg', progress: deterministicProgress(278) },
  { id: 279, code: '8.4.3', parentId: 77, title: 'Effective system for meeting principal/teachers and feasible solutions', image: '/persp-7.svg', progress: deterministicProgress(279) },
  { id: 280, code: '8.5.1', parentId: 78, title: 'Identifying resources for community and holding community activities', image: '/persp-8.svg', progress: deterministicProgress(280) },
  { id: 281, code: '8.5.2', parentId: 78, title: 'Providing assistance for community problems and keeping records', image: '/persp-1.svg', progress: deterministicProgress(281) },
];

export type Perspective = { id: number; code: string; title: string; image: string; progress: number; parentId?: number };

export const getPerspective = (id: number): Perspective | null => mockPerspectives.find((p) => p.id === id) || null;

export function getTopLevelParent(id: number): Perspective | null {
  let current = getPerspective(id);
  while (current && current.parentId) {
    current = getPerspective(current.parentId);
  }
  return current;
}

export function getChildren(perspectiveId:number){
  return mockPerspectives.filter(p => p.parentId === perspectiveId);
}

export function getDescendantIds(perspectiveId:number){
  const out = new Set<number>();
  function walk(id:number){
    out.add(id);
    const kids = getChildren(id);
    for(const k of kids) walk(k.id);
  }
  walk(perspectiveId);
  return Array.from(out);
}

// Generate mock events distributed across the expanded perspective set
export type MockEvent = {
  id: number
  perspective: number
  date: string
  title?: string
  description?: string
  files?: unknown[]
  status?: MockEventStatus
  score?: number
  completion?: number
  hosted_from?: string
  hosted_to?: string
}

export const mockEvents: MockEvent[] = Array.from({ length: 210 }).map((_, idx) => {
  const perspective = (idx % mockPerspectives.length) + 1;
  const status: MockEventStatus = idx % 3 === 0 ? 'PENDING' : idx % 3 === 1 ? 'VP_APPROVED' : 'FINALIZED';
  return {
    id: idx + 1,
    perspective,
    title: `Event ${idx + 1}`,
    description: `Mock evidence entry ${idx + 1} for perspective ${perspective}`,
    date: new Date(MOCK_EVENT_BASE_TIME - idx * 1000 * 60 * 60 * 24).toISOString(),
    files: [],
    status,
    score: eventScoreForStatus(status),
    completion: eventCompletionForStatus(status),
  };
});

const perspectiveIdsWithEvents = new Set(mockEvents.map((event) => event.perspective))

for (const perspective of mockPerspectives) {
  const descendantIds = getDescendantIds(perspective.id)
  const scores = mockEvents
    .filter((event) => descendantIds.includes(event.perspective))
    .map((event) => event.score ?? eventScoreForStatus(event.status))

  perspective.progress = scores.length
    ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
    : (perspectiveIdsWithEvents.has(perspective.id) ? deterministicProgress(perspective.id) : 0)
}

export function getEventsForPerspective(perspectiveId: number, page = 1, pageSize = 6, includeDescendants = false) {
  let filterIds = [perspectiveId];
  if (includeDescendants) filterIds = getDescendantIds(perspectiveId);
  const items = mockEvents.filter((e) => filterIds.includes(e.perspective));
  const total = items.length;
  const start = (page - 1) * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return { items: pageItems, total } as { items: MockEvent[]; total: number };
}

export function getAllEventsForPerspectiveAggregate(perspectiveId:number){
  const ids = getDescendantIds(perspectiveId);
  return mockEvents.filter(e => ids.includes(e.perspective));
}
