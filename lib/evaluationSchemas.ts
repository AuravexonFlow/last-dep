/**
 * Evaluation Schema Registry
 * Maps every indicator code to its form fields and grading rule.
 * Aligned with the Sri Lankan Ministry of Education Process.pdf (2014)
 */

export type FormFieldType =
  | 'percentage'
  | 'rating-1-6'
  | 'number'
  | 'text'
  | 'grade-columns'
  | 'teacher-marks'
  | 'readonly';

export type FormField = {
  name: string;
  label: string;
  type: FormFieldType;
  min?: number;
  max?: number;
  step?: number;
  columns?: string[];
  subFields?: FormField[];
  subSubjects?: string[];
  description?: string;
};

export type GradingRule =
  | { type: 'percentage-band' }
  | { type: 'direct-rating' }
  | { type: 'average-of-values'; valueField: string }
  | { type: 'teacher-evaluation-average'; teacherCount: number }
  | { type: 'custom-1_2_2' }
  | { type: 'custom-1_2_3' };

export type IndicatorSchema = {
  code: string;
  title: string;
  criteriaCode: string;
  fieldNumber: number;
  fields: FormField[];
  grading: GradingRule;
  maxMarks: number;
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const percentageField = (name: string, label: string): FormField => ({
  name,
  label,
  type: 'percentage',
  min: 0,
  max: 100,
  step: 0.01,
});

const numberField = (name: string, label: string, min = 0, max?: number, step = 1): FormField => ({
  name,
  label,
  type: 'number',
  min,
  max,
  step,
});

const ratingField = (name: string, label: string): FormField => ({
  name,
  label,
  type: 'rating-1-6',
});

const readonlyField = (name: string, label: string): FormField => ({
  name,
  label,
  type: 'readonly',
});

const gradeColumnsField = (
  name: string,
  label: string,
  columns: string[],
  extraSubFields?: FormField[],
  subSubjects?: string[]
): FormField => ({
  name,
  label,
  type: 'grade-columns',
  columns,
  subFields: extraSubFields,
  subSubjects,
});

const teacherMarksField = (indicatorLabel: string): FormField => ({
  name: 'teacherMarks',
  label: indicatorLabel,
  type: 'teacher-marks',
  columns: ['T.1', 'T.2', 'T.3', 'T.4'],
});

// ---------------------------------------------------------------------------
// Field 1 – Student Achievement
// ---------------------------------------------------------------------------

const field1Schemas: IndicatorSchema[] = [
  // 1.1 Primary
  {
    code: '1.1.1.1',
    title: 'Percentage of students who achieved the 40 competencies at the end of the First Key Stage',
    criteriaCode: '1.1.1',
    fieldNumber: 1,
    fields: [
      numberField('totalStudents', 'Total number of students'),
      percentageField('percentage', 'Percentage of students who achieved each competency level'),
    ],
    grading: { type: 'percentage-band' },
    maxMarks: 6,
  },
  {
    code: '1.1.1.2',
    title: 'Percentage of students who achieved the 52 competencies at the end of the Second Key Stage',
    criteriaCode: '1.1.1',
    fieldNumber: 1,
    fields: [
      numberField('totalStudents', 'Total number of students'),
      percentageField('percentage', 'Percentage of students who achieved each competency level'),
    ],
    grading: { type: 'percentage-band' },
    maxMarks: 6,
  },
  {
    code: '1.1.1.3',
    title: 'Percentage of students that has reached the 55 competencies at the end of the Third Key Stage',
    criteriaCode: '1.1.1',
    fieldNumber: 1,
    fields: [
      numberField('totalStudents', 'Total number of students'),
      percentageField('percentage', 'Percentage of students who achieved each competency level'),
    ],
    grading: { type: 'percentage-band' },
    maxMarks: 6,
  },
  {
    code: '1.1.2.1',
    title: 'Percentage of students who obtained above 70 marks in the Grade 5 Scholarship Examination',
    criteriaCode: '1.1.2',
    fieldNumber: 1,
    fields: [
      numberField('totalStudents', 'Total number of students who sat the examination'),
      percentageField('percentage', 'Percentage of students'),
    ],
    grading: { type: 'percentage-band' },
    maxMarks: 6,
  },
  // 1.2.1 National level examination results
  ...[
    { code: '1.2.1.1', title: 'Qualified for the Advanced Level Examination from the Ordinary Level Examination' },
    { code: '1.2.1.2', title: 'Qualified for the university entrance from the Advanced Level Examination (Arts Stream)' },
    { code: '1.2.1.3', title: 'Qualified for the university entrance from the Advanced Level Examination (Commerce Stream)' },
    { code: '1.2.1.4', title: 'Qualified for the university entrance from the Advanced Level Examination (Science Stream)' },
    { code: '1.2.1.5', title: 'Qualified for the university entrance from the Advanced Level Examination (Mathematics Stream)' },
    { code: '1.2.1.6', title: 'Qualified for the university entrance from the Advanced Level Examination (Technological Stream)' },
  ].map((s) => ({
    code: s.code,
    title: s.title,
    criteriaCode: '1.2.1',
    fieldNumber: 1,
    fields: [percentageField('percentage', 'Percentage of students')],
    grading: { type: 'percentage-band' } as GradingRule,
    maxMarks: 6,
  })),
  // 1.2.2 Progress of term test marks – Grades 6-11 core subjects
  ...[
    { code: '1.2.2.1', title: 'Sinhala/Tamil (First Language)' },
    { code: '1.2.2.2', title: 'Mathematics' },
    { code: '1.2.2.3', title: 'Science' },
    { code: '1.2.2.4', title: 'English' },
    { code: '1.2.2.5', title: 'History' },
    { code: '1.2.2.6', title: 'Religion' },
  ].map((s) => ({
    code: s.code,
    title: s.title,
    criteriaCode: '1.2.2',
    fieldNumber: 1,
    fields: [
      gradeColumnsField('grades', s.title, ['6', '7', '8', '9', '10', '11'], [
        readonlyField('average', 'Average Percentage'),
        readonlyField('marks', 'Marks'),
      ]),
    ],
    grading: { type: 'custom-1_2_2' } as GradingRule,
    maxMarks: 6,
  })),
  // 1.2.2.7 Other Subjects grade 6-9
  {
    code: '1.2.2.7',
    title: 'Other Subjects of grade 6-9',
    criteriaCode: '1.2.2',
    fieldNumber: 1,
    fields: [
      gradeColumnsField('subjects', 'Subjects', ['6', '7', '8', '9'], [
        readonlyField('average', 'Average Percentage'),
        readonlyField('mid', 'Mid Percentage'),
        readonlyField('marks', 'Marks'),
      ], [
        'Geography',
        'Life Competencies and Citizenship Education',
        'Second Language (Sinhala/Tamil)',
        'Health and Physical Education',
        'Practical and technical skills',
      ]),
    ],
    grading: { type: 'custom-1_2_2' },
    maxMarks: 6,
  },
  // 1.2.2.8 Aesthetic Subjects
  {
    code: '1.2.2.8',
    title: 'Aesthetic Subjects',
    criteriaCode: '1.2.2',
    fieldNumber: 1,
    fields: [
      gradeColumnsField('subjects', 'Aesthetic Subjects', ['6', '7', '8', '9', '10', '11'], [
        readonlyField('average', 'Average Percentage'),
        readonlyField('mid', 'Mid Percentage'),
        readonlyField('marks', 'Marks'),
      ], [
        'Arts',
        'Dancing',
        'Music',
        'Drama and Theatre',
        'Sinhala/English Literature',
      ]),
    ],
    grading: { type: 'custom-1_2_2' },
    maxMarks: 6,
  },
  // 1.2.2.9 Optional Category 1 – grades 10-11 only, 3 sub-subjects
  {
    code: '1.2.2.9',
    title: 'Optional Subjects (Category 1)',
    criteriaCode: '1.2.2',
    fieldNumber: 1,
    fields: [
      gradeColumnsField('subjects', 'Optional Subjects (Category 1)', ['10', '11'], [
        readonlyField('average', 'Average Percentage'),
        readonlyField('mid', 'Mid Percentage'),
        readonlyField('marks', 'Marks'),
      ], [
        'Optional Subject 1',
        'Optional Subject 2',
        'Optional Subject 3',
      ]),
    ],
    grading: { type: 'custom-1_2_2' },
    maxMarks: 6,
  },
  // 1.2.2.10 Optional Category III – grades 10-11 only, 2 sub-subjects
  {
    code: '1.2.2.10',
    title: 'Optional Subjects (Category III)',
    criteriaCode: '1.2.2',
    fieldNumber: 1,
    fields: [
      gradeColumnsField('subjects', 'Optional Subjects (Category III)', ['10', '11'], [
        readonlyField('average', 'Average Percentage'),
        readonlyField('mid', 'Mid Percentage'),
        readonlyField('marks', 'Marks'),
      ], [
        'Optional Subject 1',
        'Optional Subject 2',
      ]),
    ],
    grading: { type: 'custom-1_2_2' },
    maxMarks: 6,
  },
  // 1.2.2.11 – 1.2.2.15 Grades 12-13 streams
  ...[
    { code: '1.2.2.11', title: 'Arts Stream' },
    { code: '1.2.2.12', title: 'Commerce Stream' },
    { code: '1.2.2.13', title: 'Science Stream' },
    { code: '1.2.2.14', title: 'Mathematics Stream' },
    { code: '1.2.2.15', title: 'Technology Stream' },
  ].map((s) => ({
    code: s.code,
    title: s.title,
    criteriaCode: '1.2.2',
    fieldNumber: 1,
    fields: [
      gradeColumnsField('stream', s.title, ['Grade 12', 'Grade 13'], [
        readonlyField('average', 'Average Percentage'),
        readonlyField('marks', 'Marks'),
      ]),
    ],
    grading: { type: 'custom-1_2_2' } as GradingRule,
    maxMarks: 6,
  })),
  // 1.2.3 Progress of School Based Assessment
  ...[
    { code: '1.2.3.1', title: 'Grade 6-9' },
    { code: '1.2.3.2', title: 'Grade 10-11' },
    { code: '1.2.3.3', title: 'Grade 12-13' },
  ].map((s) => ({
    code: s.code,
    title: s.title,
    criteriaCode: '1.2.3',
    fieldNumber: 1,
    fields: [
      percentageField('totalClasses', 'Total number of classes'),
      percentageField('completedClasses', 'Number of classes that have completed the school based assessments'),
      readonlyField('percentage', 'Percentage'),
      readonlyField('marks', 'Marks'),
    ],
    grading: { type: 'custom-1_2_3' } as GradingRule,
    maxMarks: 6,
  })),
  // 1.2.4 Analyzing the achievement level
  ...[
    { code: '1.2.4.1', title: 'Preparation of plan, implementing, maintaining records, analyzing the record of marks and implementing feedback programmes based on the findings' },
    { code: '1.2.4.2', title: 'Preparation of plan, implementing, maintaining records, analyzing the record of marks and implementing feedback programmes based on the findings' },
    { code: '1.2.4.3', title: 'Preparation of plan, implementing, maintaining records, analyzing the record of marks and implementing feedback programmes based on the findings' },
    { code: '1.2.4.4', title: 'Term test marks of all the classes are entered in the Marks register and certified by the Principal' },
    { code: '1.2.4.5', title: 'Feedback programmes and projects are planned and implemented based on the findings of the analysis of term test marks of Grades 6-9' },
    { code: '1.2.4.6', title: 'Feedback programmes and projects have been planned and implemented based on the findings of the analysis of term test marks of Grades 10-11' },
    { code: '1.2.4.7', title: 'Feedback programmes and projects have been planned and implemented based on the findings of the analysis of term test marks of Grades 12-13' },
  ].map((s) => ({
    code: s.code,
    title: s.title,
    criteriaCode: '1.2.4',
    fieldNumber: 1,
    fields: [ratingField('rating', 'Marks awarded')],
    grading: { type: 'direct-rating' } as GradingRule,
    maxMarks: 6,
  })),
];

// ---------------------------------------------------------------------------
// Field 2 – Learning, Teaching and Assessment (Teacher Evaluation)
// ---------------------------------------------------------------------------

const field2Indicators = [
  // 2.1 Planning and approach to the lesson
  { code: '2.1.1', title: 'Subject policy, term, week and daily notes have been prepared and approved' },
  { code: '2.1.2', title: 'The lesson objectives and the competencies have been clearly indicated in the plan' },
  { code: '2.1.3', title: 'Accuracy and adequacy of the subject content' },
  { code: '2.1.4', title: 'Inclusion of various strategies and teaching methods paying attention to learning styles and individual differences of students' },
  { code: '2.1.5', title: 'Paying attention to suitable teaching aids and enjoyable learning opportunities' },
  { code: '2.1.6', title: 'Presence of a pleasant learning environment and displaying of teaching-learning resources in the classroom' },
  { code: '2.1.7', title: 'Paying attention to learning opportunities that help students to gain real life experiences' },
  { code: '2.1.8', title: 'Preparation of a teaching-learning process based on activities' },
  { code: '2.1.9', title: 'Starting the lesson in an attractive manner' },
  // 2.2 High quality lesson development
  { code: '2.2.1', title: 'Delivering the lesson step by step according to the plan' },
  { code: '2.2.2', title: 'Maximum use of assessments/ activities resources and teaching aids and effectively in addition to the text book' },
  { code: '2.2.3', title: 'Encouraging the students to ask questions and directing them to act logically' },
  { code: '2.2.4', title: 'Using examples, targeted questions and assignments that suit the different levels of knowledge/ abilities of the students' },
  { code: '2.2.5', title: 'Developing the lesson taking account of the learners\' responses, following a student active teaching pattern and time management' },
  { code: '2.2.6', title: 'Guiding the students to learn as a group with effective interrelations of student-student and teacher-student' },
  { code: '2.2.7', title: 'Guiding the students to do activities, to develop their creativity and other skills' },
  { code: '2.2.8', title: 'Guiding the students for self-directed learning and providing necessary assistance' },
  { code: '2.2.9', title: 'Arranging the lesson to give students real life experiences' },
  // 2.3 Assessment
  { code: '2.3.1', title: 'Providing opportunities to students present their findings, appreciates and correcting them' },
  { code: '2.3.2', title: 'Giving a summary at the end of the lesson to consolidate learning' },
  { code: '2.3.3', title: 'Using suitable assessment/evaluation tools and understanding the strengths and the development needs of students' },
  { code: '2.3.4', title: 'Organizing feedback and feed forward activities' },
  // 2.4 Individual responsibilities and personality
  { code: '2.4.1', title: 'Keeping proper inter-personal relationship with students as well as other staff and making a proper contributing to other activities at the school' },
  { code: '2.4.2', title: 'Taking of personal leave is minimal and has provided assignments/ activities for use during the absence' },
  { code: '2.4.3', title: 'Arriving at school and classroom on time and maintaining records in the class record books' },
  { code: '2.4.4', title: 'Demonstrating a proper personality and self-reliance' },
  { code: '2.4.5', title: 'Completing assessment/SBA properly, analyzing and implementing remedial programmes' },
  { code: '2.4.6', title: 'Working to achieve the targets of the syllabus during the relevant time period' },
  { code: '2.4.7', title: 'Examining the accuracy of the exercises and giving students necessary advice' },
  { code: '2.4.8', title: 'Participating in training programmes and keeping the professional knowledge up-to-date' },
];

const field2Schemas: IndicatorSchema[] = field2Indicators.map((ind) => {
  const criteriaCode = ind.code.slice(0, 3); // e.g. "2.1"
  return {
    code: ind.code,
    title: ind.title,
    criteriaCode,
    fieldNumber: 2,
    fields: [teacherMarksField(ind.title)],
    grading: { type: 'teacher-evaluation-average', teacherCount: 4 },
    maxMarks: 6,
  };
});

// ---------------------------------------------------------------------------
// Fields 3-8 – Direct 1-6 rating (bulk generation)
// ---------------------------------------------------------------------------

const fields3to8Raw: { fieldNum: number; criteriaPrefix: string; indicators: { code: string; title: string }[] }[] = [
  // Field 3 – Formal Curriculum Management
  {
    fieldNum: 3,
    criteriaPrefix: '3',
    indicators: [
      { code: '3.1.1', title: 'Displaying national educational goals and basic competencies in the school premises and the school community has been made aware of the national goals and basic competencies' },
      { code: '3.1.2', title: 'Preparation and implementation of the annual curriculum plan ensuring the achievement of the national goals and basic competencies' },
      { code: '3.2.1', title: 'Assigning the responsibility of one key stage to a particular teacher and monitoring the progress' },
      { code: '3.2.2', title: 'Providing maximum opportunities for planned activities, play area and class work related to the first, second and third stages, according to the circulars' },
      { code: '3.2.3', title: 'Working to confirm the pre-language and basic mathematical concepts and implementation of Activity Based English & Tamil programmes' },
      { code: '3.3.1', title: 'Implementation of the programme to identify the strengths /weaknesses of the students who enter Grades 1 and 3, and maintaining updated records, notes and documents pertaining to each student' },
      { code: '3.3.2', title: 'Planning the teaching – learning process through the findings of the student identification programme' },
      { code: '3.3.3', title: 'Implementation of projects / feedback activities on the basis of the findings from the analysis of assessment reports' },
      { code: '3.3.4', title: 'Making teacher aware that provide the assessment information of essential competencies from one stage to another and implement a monitoring programme in this regard' },
      { code: '3.4.1', title: 'Maintenance of space for wall paper and creation boards and keeping them up dated' },
      { code: '3.4.2', title: 'Protection and the safety of the equipment and the facilities of the classrooms and keeping these up-to-date' },
      { code: '3.4.3', title: 'Planning of specific places in the class room for various activities using these and ensuring easy access to them for activities (work table, book corner, class library)' },
      { code: '3.5.1', title: 'Identification of the children with special educational needs or require special attention, and the preparation and implementation of teaching-learning activities for them' },
      { code: '3.5.2', title: 'If an inclusive educational programme is implemented, adjusting the teaching-learning process to suit them as well and maintain progress report' },
      { code: '3.5.3', title: 'If there is a special education unit, maintaining it with necessary facilities, access ways and provides an attractive learning environment' },
      { code: '3.6.1', title: 'Responsibility regarding textbooks, syllabi, and teacher instructional manuals is entrusted to a particular teacher and Identification of the requirement and take necessary steps to fulfill them' },
      { code: '3.6.2', title: 'Textbooks, syllabi, and teacher instructional manuals are recorded, stored properly, all are appropriately distributed and actions are taken for taking back' },
      { code: '3.7.1', title: 'Basic information in the class record books are completed accurately and record books are kept up-to-date' },
      { code: '3.7.2', title: 'The lessons taught are recorded immediately after the lesson and monitored regularly' },
      { code: '3.7.3', title: 'Summary reports are prepared daily, weekly and termly and feedback is given on the basis of an analysis of these records' },
      { code: '3.7.4', title: 'Implementation of suitable programmes to cover the duties of absent teacher' },
      { code: '3.8.1', title: 'Planning and implementation of projects for developing student competencies and maintaining proper record' },
      { code: '3.8.2', title: 'Organizing projects involving all the students from grade 6 to 11, guiding them and monitoring' },
      { code: '3.8.3', title: 'Getting the GCE Advanced level students involved in doing various projects and the monitoring is done by teachers' },
      { code: '3.8.4', title: 'Implementation of different programmes based on the current requirements ( English as a life skill programme , General ICT...)' },
    ],
  },
  // Field 4 – Co-curricular Activities
  {
    fieldNum: 4,
    criteriaPrefix: '4',
    indicators: [
      { code: '4.1.1', title: 'Preparation and implementation of an annual plan and a calendar for Co - curricular activities including development of different skills, interests and cultural awareness' },
      { code: '4.1.2', title: 'Assigning of responsibilities to all the teachers and making arrangements to implement extra educational programmes for students who engage in co-curricular activities' },
      { code: '4.2.1', title: 'Preparation of a plan for co - curricular activities in the primary section considering individual needs of students / age groups' },
      { code: '4.2.2', title: 'Implementation and monitoring of co – curricular activities related to the primary section' },
      { code: '4.2.3', title: 'Implementation of physical fitness programmes relevant to each key stage and getting students engage in this' },
      { code: '4.2.4', title: 'Implementation of optional programmes for the third key stage' },
      { code: '4.3.1', title: 'Utilizing a transparent selection methodology to select students for each activity and providing opportunities for students to engage in different sports depending on their abilities and preferences' },
      { code: '4.3.2', title: 'Examining the physical fitness of students before allowing them to take part in sports competitions and enabling students to take part in competitions after being properly trained' },
      { code: '4.4.1', title: 'Competitions, aesthetic programmes, debates and language workshops are conducted' },
      { code: '4.4.2', title: 'Implementing different clubs and societies and guiding students to involve in creative opportunities (wall papers, magazines, newspapers, new innovations, social service programmes)' },
      { code: '4.4.3', title: 'Implementing programmes like Scouting, Saukyadana Movements, First–aid, Red Cross, St. John Ambulance Service, Environmental Cadets Corps......' },
      { code: '4.4.4', title: 'Maintaining updated records of different programmes and the records of special victories / achievements (records, newspaper articles, notes/ photographs / video )' },
      { code: '4.5.1', title: 'Implementation of programmes to develop students\' code of ethics, religious , values, culture and wellbeing' },
      { code: '4.5.2', title: 'Implementation of different programmes to promote national integrity and implementation of programmes to develop leadership and positive attitudes' },
    ],
  },
  // Field 5 – Student Welfare
  {
    fieldNum: 5,
    criteriaPrefix: '5',
    indicators: [
      { code: '5.1.1', title: 'Assigning responsibilities for guidance and counselling, and implementing programmes and making the school community aware of such programmes' },
      { code: '5.1.2', title: 'Availability of a clear methodology to identify students\' problems and allocation of a suitable place and time to discuss concerns/issues' },
      { code: '5.1.3', title: 'Appropriate actions are taken to resolve the problems of the students established by the counsellor and detailed confidential records are kept' },
      { code: '5.2.1', title: 'Identifying the reasons behind the late attendance of students, availability of an awareness programme for the parents of regular late-comers and adoption of different strategies to prevent late attendance' },
      { code: '5.2.2', title: 'Awareness of the school on the transport modes used by the students and intervention of the school in issues related to the arrival and departure of students (if reported)' },
      { code: '5.3.1', title: 'A collection of information about vocational training courses and centres is maintained and the assistance of resource persons is sought whenever it is necessary to support and advise students' },
      { code: '5.3.2', title: 'The interests and skills of secondary students are identified and steps are taken to inform and guide school leavers and parents to select relevant vocational training courses and centres' },
      { code: '5.4.1', title: 'Students with socio - economic problems are readily identified at the classroom level and appropriate programmes / projects are planned to provide assistance for such students' },
      { code: '5.4.2', title: 'Identifying and getting the support of donors to provide assistance for such students and availability of a transparent, systematic methodology to distribute donations while maintaining confidentiality of the process' },
      { code: '5.5.1', title: 'Implementation of school health promotion programmes and making students aware of good personal hygiene and good health habits (medical clinics, first -aid programmes.......)' },
      { code: '5.5.2', title: 'Implementation of different nutritional programmes' },
      { code: '5.5.3', title: 'Making students aware of the dangers in usage of drugs and tobacco and organizing programmes on prevention of abuse of drug and tobacco' },
      { code: '5.6.1', title: 'Availability of adequate fresh water and toilet facilities for students and staff, and implementation of a systematic procedure for daily cleaning of toilets' },
      { code: '5.6.2', title: 'Maintaining a systematic procedure for garbage disposal and recycling' },
      { code: '5.6.3', title: 'Taking steps to prevent epidemics, breeding of flies and mosquitoes and making students aware of these matters' },
      { code: '5.7.1', title: 'Availability of a programme according to the circular to ensure child protection, and assigning responsibilities to a teacher to co–ordinate this' },
      { code: '5.7.2', title: 'Making the school community aware of instances of child abuse and empowering students to take self-protective steps against this' },
      { code: '5.7.3', title: 'Systematic maintenance of confidential records relating to child protection and getting assistance of relevant professionals/institutions whenever necessary' },
      { code: '5.8.1', title: 'Running the school canteen according to the circular and making the community aware of it' },
      { code: '5.8.2', title: 'Maintaining cleanliness and neatness in storing food and utensils and maintaining a proper monitoring system' },
      { code: '5.9.1', title: 'Establishment of Disaster Management Committees and active implementation of these and identification of possible disasters and the institutions which can assist in a disaster' },
      { code: '5.9.2', title: 'Identifying strategies to minimize disasters and making the school community aware of these and availability of a signal system to inform others of a disaster and conducting rehearsals on behaving in the event of a disaster' },
    ],
  },
  // Field 6 – Leadership and Management
  {
    fieldNum: 6,
    criteriaPrefix: '6',
    indicators: [
      { code: '6.1.1', title: 'The school\'s vision and mission are clearly prepared according to the educational aims and displayed' },
      { code: '6.1.2', title: 'Making the entire school community aware of the vision and mission and making arrangement to get participation of them to act accordingly' },
      { code: '6.2.1', title: 'The plan has identified targets and the correct strategies which take account of the analysis of the assessments and suggestions of the community and plan accordingly' },
      { code: '6.2.2', title: 'Special attention is given to identify programmes and projects in order to develop the teaching-learning process' },
      { code: '6.2.3', title: 'The plan is prepared according to the partial development approach, including estimates relevant to the programmes and projects and the rolling plan' },
      { code: '6.2.4', title: 'Preparing the implementation plan and school calendar on the priority of five year plan, responsibilities are precisely allocated and action is taken for getting approval' },
      { code: '6.2.5', title: 'Implementing targeted programmes according to the annual plan and amending programmes with proper monitoring' },
      { code: '6.3.1', title: 'Everyone in the school community possesses and accepts a good vision of the leadership' },
      { code: '6.3.2', title: 'School leaders promote, implement and practice a participatory management pattern to bring the school to a high standard with responsibility and dedication of all' },
      { code: '6.4.1', title: 'The school community is made aware of the school development programmes and getting support for implementing them (school improvement)' },
      { code: '6.4.2', title: 'School development committees are established and implemented (School Development Committee, procurement Committee)' },
      { code: '6.4.3', title: 'Programmes are implemented productively and Progress reports are maintained systematically and feedback programmes are implemented effectively' },
      { code: '6.5.1', title: 'The time table is prepared to get the maximum use of the teachers and other resources and the time table is duly approved and displayed' },
      { code: '6.5.2', title: 'The implementation of the regular and relief time tables are properly monitored' },
      { code: '6.6.1', title: 'A systematic programme is maintained for starting and ending of the school day (religious activities and other programmes...)' },
      { code: '6.6.2', title: 'The morning health programme is implemented consistently and teachers and students participate' },
      { code: '6.7.1', title: 'Responsibilities entrusted to the school to implement accounts according to the relevant circulars are carried out properly and an effective monitoring system is applied (The accounts; School Development Society, Teacher Salaries and other financial accounts of the school)' },
      { code: '6.7.2', title: 'Updated files relevant to the accounts are maintained systematically' },
      { code: '6.7.3', title: 'Close attention is given to the annual programme of spending and allocating money effectively' },
      { code: '6.7.4', title: 'Monitoring activities are systematically carried out for all funds, with transparency' },
      { code: '6.8.1', title: 'A systematic plan for internal evaluation is prepared, assigning duties according to aspects to be assessed, and implemented' },
      { code: '6.8.2', title: 'Internal self-assessment and external evaluation data are analyzed to identify the school\'s strengths and weaknesses and feedback is provided to all stakeholders' },
      { code: '6.8.3', title: 'Identified needs arising from school self-evaluation form the development agenda in the annual improvement programme' },
      { code: '6.8.4', title: 'Standard arrangements are followed for internal and external evaluation, records are maintained and agreed development points are implemented to bring about improvement' },
      { code: '6.9.1', title: 'The school admission register is maintained properly, kept up-to-date and daily attendance registers are marked accurately and clearly and maintained well' },
      { code: '6.9.2', title: 'Summaries are maintained on the basis of daily/weekly/ monthly/ yearly attendance in the daily attendance registers and attendance summaries are analyzed to identify problems and appropriate remedial measures are applied' },
      { code: '6.10.1', title: 'Academic and non–academic attendance registers are closed in due time and are monitored properly and keep records of absentees' },
      { code: '6.10.2', title: 'Leave is obtained with prior approval, arrangements are in place for covering the duties of an absent staff member and unpaid leave is recorded' },
      { code: '6.10.3', title: 'Staff attendance problems are identified through analyzing summaries, applying remedial measures and using outcomes to award any salary increments due' },
      { code: '6.10.4', title: 'Records of late attendance/daily attendance/short leave are maintained and kept up-to-date' },
      { code: '6.11.1', title: 'Requirements of the school for academic and non academic staff, taking account of deficiencies and excesses according to the circular are recorded and the relevant authorities are informed' },
      { code: '6.11.2', title: 'The expected duties of academic and non-academic staff are set out in writing and a methodology is implemented consistently for supervising the duties' },
      { code: '6.12.1', title: 'A programme for the professional development of all academic and non - academic staff is in place and a pool of professional resource persons to lead school based teacher development' },
      { code: '6.12.2', title: 'Professional development programmes, Quality Circles/School Based Teacher Development programmes and professional development programmes for non - academic staff are implemented effectively with the participation of all' },
      { code: '6.12.3', title: 'Opportunities are provided to all teachers to participate in various vocational and professional development programmes conducted by educational and other institutions and there is a process in place for sharing and exchanging experiences to the other groups of staff' },
      { code: '6.13.1', title: 'A record of students, staff and physical resources are maintained' },
      { code: '6.13.2', title: 'A record of information is held relating to students achievement (Examinations / projects / Assessments / marks records)' },
      { code: '6.13.3', title: 'The school has an effective and consistent method of getting details in an easy way, distributing and updating and displaying the information and using this for taking decisions' },
      { code: '6.14.1', title: 'Implementing disciplinary boards/Committees, holding meetings , Keeping records and having a proper method to solve identified disciplinary problems and potential disciplinary problems' },
      { code: '6.14.2', title: 'Having a school disciplinary code for students, academic and non academic staff and making the school community aware of it and updating the disciplinary code based on needs' },
      { code: '6.15.1', title: 'Performance assessments are conducted for both academic and non-academic staff and data is entered into the records held in personal files' },
      { code: '6.15.2', title: 'Performance problems and strengths of staff are identified and necessary evaluation steps are taken to identify performance problems and strengths of staff with special skills and to provide necessary support for improvement' },
      { code: '6.16.1', title: 'All files are maintained according to office regulations and documents and information are kept systematically which can be easily accessed' },
      { code: '6.16.2', title: 'Necessary old files and documents are retained carefully for future reference and remove unnecessary files methodically' },
      { code: '6.16.3', title: 'The school has a systematic process for noting receipt of daily mail and keeping notes for any relevant actions required to be taken in response to received letters' },
    ],
  },
  // Field 7 – Physical Resource Management
  {
    fieldNum: 7,
    criteriaPrefix: '7',
    indicators: [
      { code: '7.1.1', title: 'Updated school map is displayed and all the buildings and other aspects of premises are clearly named' },
      { code: '7.1.2', title: 'A programme is in place and is consistently implemented to keep the school premises clean and to preserve it and effective agricultural crops and flowers are maintained within the school\'s boundaries' },
      { code: '7.1.3', title: 'Creative learning opportunities are provided for within the school campus' },
      { code: '7.2.1', title: 'Different sections of the school are reserved for different purposes and the maximum use is made of all available resources and well maintained' },
      { code: '7.2.2', title: 'Classrooms are maintained in an attractive and clean manner and a stimulating learning environment is created' },
      { code: '7.2.3', title: 'Electricity and water are used very carefully and use is monitored' },
      { code: '7.2.4', title: 'Maintenance of physical environment in office' },
      { code: '7.3.1', title: 'There is a proper storage of broken furniture and equipment available and facilities for repairing damaged furniture and the proper disposal of broken furniture' },
      { code: '7.3.2', title: 'There are good procedures for maintaining and repairing all available learning aids and equipment in primary and secondary sections' },
      { code: '7.4.1', title: 'Updating and maintaining main inventory and relevant sub - inventories properly (equipment are included in proper inventories and stock books are well balanced)' },
      { code: '7.4.2', title: 'The zonal education office is made aware of board of surveys in correct time and action is taken to implement recommendations' },
      { code: '7.5.1', title: 'Laboratories are maintained in a clean and attractive manner and productive use is made of these' },
      { code: '7.5.2', title: 'All chemicals and equipment are properly labeled, kept securely and safely and used effectively' },
      { code: '7.5.3', title: 'A systematic timetable is in place for the use of laboratories covering all the grades, including use for preparatory work' },
      { code: '7.6.1', title: 'Books, daily newspapers and magazines and other reading material are obtained and documented according to agreed classification and all are kept in an orderly manner' },
      { code: '7.6.2', title: 'There is a systematic timetable for the use of the library and a record is held of its use' },
      { code: '7.6.3', title: 'The school library has been well developed as a learning resource centre and use of best practices is promoted (class libraries, reading corners, birthday present books, \'sacks of books\')' },
      { code: '7.6.4', title: 'There is a systematic way of lending books, acknowledging receipt of returned books, and of maximizing use of library resources and preserving them' },
      { code: '7.7.1', title: 'The computer unit is maintained as a clean and tidy place while creating a stimulating learning environment and maintaining and updating hardware and software properly' },
      { code: '7.7.2', title: 'All computers are marked with a proper numbering to support system and a series of guidelines and visual aids to support their use are on display' },
      { code: '7.7.3', title: 'All relevant documents held in the information and communication centre are used in computer units accord with the centre\'s handbook (log entry book, lists of goods, stable assets, consumables, documents and record books etc.)' },
      { code: '7.7.4', title: 'The learning-teaching process is facilitated with good quality internet access and different software resources' },
      { code: '7.8.1', title: 'Mathematics lab, Language lab, Home science unit, Agriculture unit, Aesthetic unit, \'Mahindodaya\' Technical laboratory, and all other special units have learning environment and responsibility for each unit are assigned to relevant teachers' },
      { code: '7.8.2', title: 'All the above units are kept clean and safety and actions have been taken to develop them' },
      { code: '7.8.3', title: 'Time tables are prepared to ensure maximum use of resource spaces and relevant information is displayed' },
      { code: '7.8.4', title: 'Maximum use and maintenance of other physical resources ( playground and school sports equipment,......)' },
    ],
  },
  // Field 8 – School and Community
  {
    fieldNum: 8,
    criteriaPrefix: '8',
    indicators: [
      { code: '8.1.1', title: 'Class circles are established in all classes, meetings are held at least once a term and decisions taken at class circles are implemented and records are maintained' },
      { code: '8.1.2', title: 'Parents are made aware of the curriculum, new trends, projects, evaluation and circulars in class circles' },
      { code: '8.1.3', title: 'Parents are made aware of each student\'s progress, obtaining their ideas and they are encouraged to be involved in feedback and feed forward about their child' },
      { code: '8.2.1', title: 'Identifying and making preparations of special occasions where community support is required and the school is successful in attracting sponsorship from the related community for school activities (School Quality Educational Development Programmes/ reconstruction/ beautifying the school environment/ providing security)' },
      { code: '8.2.2', title: 'Maintain upto date records of past pupils, government institutions, resource persons and other institutions and the school are successful in attracting sponsorship from institutions and individuals' },
      { code: '8.3.1', title: 'School Development Society and committee meetings are held on time/ maximum participation of parents and committee members is achieved' },
      { code: '8.3.2', title: 'Updated records of memberships of SDS and minutes of the School Development Society are maintained and good attention is paid to the preparation of relevant files' },
      { code: '8.3.3', title: 'Decisions taken for the development of the school at the School Development Society are implemented and progress made is reported at future meetings' },
      { code: '8.4.1', title: 'The school makes effective use of different communication modes (notice boards/ internal notice books/ teacher – parent record books)' },
      { code: '8.4.2', title: 'The school takes effective steps to make the community aware of the special programmes implemented in the school and a good methods are implemented to gather ideas from the community (suggestion boxes, questionnaires)' },
      { code: '8.4.3', title: 'There is an effective system for meeting the principal / teachers, and records of community needs and details of feasible solutions are accessible' },
      { code: '8.5.1', title: 'The school takes good steps to identify and make the community aware of the resources which can be given to the community by the school and the school holds different community activities (Clinics / Shramadana Campaigns)' },
      { code: '8.5.2', title: 'The school takes good steps to identify and provide assistance when necessary for any problem faced by the community and the school keeps good records of the assistance provided to the community (notes/ photographs/ other evidence )' },
    ],
  },
];

const fields3to8Schemas: IndicatorSchema[] = fields3to8Raw.flatMap((group) =>
  group.indicators.map((ind) => {
    const criteriaCode = ind.code.slice(0, ind.code.lastIndexOf('.'));
    return {
      code: ind.code,
      title: ind.title,
      criteriaCode,
      fieldNumber: group.fieldNum,
      fields: [ratingField('rating', 'Marks awarded')],
      grading: { type: 'direct-rating' } as GradingRule,
      maxMarks: 6,
    };
  })
);

// ---------------------------------------------------------------------------
// Registry assembly
// ---------------------------------------------------------------------------

const ALL_SCHEMAS: IndicatorSchema[] = [
  ...field1Schemas,
  ...field2Schemas,
  ...fields3to8Schemas,
];

const SCHEMA_BY_CODE = new Map<string, IndicatorSchema>();
for (const s of ALL_SCHEMAS) {
  SCHEMA_BY_CODE.set(s.code, s);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function getSchemaForIndicator(code: string): IndicatorSchema | undefined {
  return SCHEMA_BY_CODE.get(code);
}

export function getIndicatorsForCriteria(criteriaCode: string): IndicatorSchema[] {
  return ALL_SCHEMAS.filter((s) => s.criteriaCode === criteriaCode);
}

export function getIndicatorsForField(fieldNumber: number): IndicatorSchema[] {
  return ALL_SCHEMAS.filter((s) => s.fieldNumber === fieldNumber);
}

export function getAllSchemas(): IndicatorSchema[] {
  return ALL_SCHEMAS.slice();
}

// Rating scale descriptions from Process.pdf page 40
export const RATING_SCALE_DESCRIPTIONS: Record<number, string> = {
  6: 'Excellent',
  5: 'Very Good',
  4: 'Good',
  3: 'Satisfactory',
  2: 'Development Required',
  1: 'Immediate Development Required',
};

// Field metadata for reports
export type FieldMeta = {
  number: number;
  name: string;
  totalIndicators: number;
  maxMarksPerIndicator: number;
};

export const FIELD_METADATA: FieldMeta[] = [
  { number: 1, name: 'Student Achievement', totalIndicators: 35, maxMarksPerIndicator: 6 },
  { number: 2, name: 'Learning, Teaching and Assessment', totalIndicators: 30, maxMarksPerIndicator: 6 },
  { number: 3, name: 'Formal Curriculum Management', totalIndicators: 25, maxMarksPerIndicator: 6 },
  { number: 4, name: 'Co-curricular Activities', totalIndicators: 14, maxMarksPerIndicator: 6 },
  { number: 5, name: 'Student Welfare', totalIndicators: 22, maxMarksPerIndicator: 6 },
  { number: 6, name: 'Leadership and Management', totalIndicators: 45, maxMarksPerIndicator: 6 },
  { number: 7, name: 'Physical Resource Management', totalIndicators: 26, maxMarksPerIndicator: 6 },
  { number: 8, name: 'School and Community', totalIndicators: 13, maxMarksPerIndicator: 6 },
];

export function getFieldMeta(fieldNumber: number): FieldMeta | undefined {
  return FIELD_METADATA.find((f) => f.number === fieldNumber);
}
