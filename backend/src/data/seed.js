export const courses = [
  {
    id: 1, title: 'UI/UX Design Fundamentals', category: 'Design', level: 'Beginner',
    instructor: 'Sarah Chen', initials: 'SC', rating: '4.9', students: '2.4k',
    lessons: 24, duration: '8 weeks', price: 2499, oldPrice: 3999,
    image: 'https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=900&q=85',
    color: 'lavender', progress: 68, enrolled: true,
  },
  {
    id: 2, title: 'Full Stack Web Development', category: 'Development', level: 'Intermediate',
    instructor: 'Marcus Johnson', initials: 'MJ', rating: '4.8', students: '1.8k',
    lessons: 42, duration: '12 weeks', price: 3999, oldPrice: 5999,
    image: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85',
    color: 'mint', progress: 34, enrolled: true,
  },
  {
    id: 3, title: 'Data Science with Python', category: 'Data Science', level: 'Beginner',
    instructor: 'Priya Sharma', initials: 'PS', rating: '4.9', students: '3.1k',
    lessons: 36, duration: '10 weeks', price: 3499, oldPrice: 4999,
    image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=85',
    color: 'peach', progress: 0, enrolled: false,
  },
  {
    id: 4, title: 'Product Management Essentials', category: 'Business', level: 'Beginner',
    instructor: 'Alex Rivera', initials: 'AR', rating: '4.7', students: '980',
    lessons: 18, duration: '6 weeks', price: 1999, oldPrice: 2999,
    image: 'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=900&q=85',
    color: 'blue', progress: 0, enrolled: false,
  },
  {
    id: 5, title: 'Digital Marketing Masterclass', category: 'Marketing', level: 'Intermediate',
    instructor: 'Nina Patel', initials: 'NP', rating: '4.8', students: '1.2k',
    lessons: 28, duration: '9 weeks', price: 2799, oldPrice: 4299,
    image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=85',
    color: 'yellow', progress: 0, enrolled: false,
  },
  {
    id: 6, title: 'Python Programming Bootcamp', category: 'Development', level: 'Beginner',
    instructor: 'David Kim', initials: 'DK', rating: '4.9', students: '2.7k',
    lessons: 32, duration: '8 weeks', price: 2299, oldPrice: 3499,
    image: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=85',
    color: 'mint', progress: 0, enrolled: false,
  },
];

export const courseDetailsDemo = {
  demoKey: 'course-details-all-sections-demo',
  title: 'DEMO: Complete Product Design Lab',
  detailsPageHeading: 'DEMO: Complete Product Design Lab',
  detailsPageSubheading: 'A sample published course with populated details across every course-page section. This is demonstration content, not a real course offering.',
  description: `DEMO: Complete Product Design Lab is a sample six-week learning experience created to preview a fully populated course page. It introduces the product design process from understanding a user problem through presenting a considered design solution. All course details, schedules, profiles, and learning materials shown here are sample content for demonstration only.

The learning path begins with user needs and journey mapping, then moves into wireframing, interactive prototyping, visual design systems, and accessibility basics. Learners see how research insights can guide design decisions, how to structure a clear interface, and how to explain the reasoning behind a proposed solution. The sample lessons include estimated durations and selected previews so the course-content layout can be explored.

Figma and FigJam are used as examples of common design tools. No prior design experience is required; basic computer skills are enough to follow the sample material. The course is intended for beginners and developing designers who want a structured introduction to product design concepts and a clearer view of how a design case study can be communicated.

The demo schedule illustrates a hybrid learning format with sample instructor-led workshops and portfolio feedback sessions. It also shows how a course can present its instructor, live batch dates, lesson access, and completion certificate. These dates and details are illustrative only and do not represent a real class, enrollment offer, or guaranteed outcome.

By the end of the sample learning path, the page demonstrates how learners could connect user needs, interface decisions, prototyping, and accessibility considerations into a coherent portfolio presentation. The course page itself is a UI preview; please do not treat its sample reviews, instructor profile, schedule, or certificate as real academy claims.`,
  descriptionInstructorIntro: `Hello, I'm Aarav Mehta, the sample instructor for this product design lab. I enjoy turning complex product challenges into clear, accessible experiences. In this demo, I'll guide you through user research, journey mapping, wireframes, prototyping, and design systems, explaining how each decision can support people's needs.

We'll use practical examples to connect the design process to a portfolio-ready case study, from the first problem statement through the final presentation. This instructor introduction is fictional demonstration content and makes no claims about real teaching history, student numbers, reviews, or outcomes.`,
  descriptionAudience: [
    'Beginners who want a structured introduction to product design and user-centered thinking.',
    'Aspiring or developing designers who want to practice research, wireframing, prototyping, and accessibility.',
    'Product managers and cross-functional teammates who want to collaborate more effectively with design teams.',
  ],
  category: 'Design',
  level: 'Intermediate',
  instructor: 'Aarav Mehta',
  initials: 'AM',
  duration: '6 weeks',
  hours: '24 hours',
  lessons: 12,
  price: 1499,
  oldPrice: 2499,
  image: '/images/course-guidance-1.png',
  previewVideoUrl: '/videos/hero.mp4',
  color: 'lavender',
  rating: '4.7',
  students: '0',
  language: ['Hindi', 'English'],
  learningMode: 'Hybrid',
  isLive: true,
  liveBatches: [
    { id: 'demo-batch-1', title: 'DEMO Batch - January 2027', startDate: '2027-01-16', time: '10:00 AM', days: 'Saturday and Sunday', timezone: 'IST', status: 'upcoming' },
  ],
  liveSchedule: [
    { id: 'demo-session-1', title: 'Live Design Workshop', startDate: '2027-01-16', time: '10:00 AM', timezone: 'IST', description: 'Sample live session for the course page preview.' },
    { id: 'demo-session-2', title: 'Portfolio Review', startDate: '2027-01-23', time: '11:00 AM', timezone: 'IST', description: 'Sample instructor-led portfolio review.' },
  ],
  instructorProfile: {
    name: 'Aarav Mehta',
    title: 'Senior Product Designer (Demo)',
    experience: '8 years of experience - sample profile',
    imageUrl: '/images/course-guidance-2.png',
    bio: 'This is a sample instructor biography used to preview the instructor section of the course details page.',
  },
  learningOutcomes: [
    'Map user journeys and identify usability gaps.',
    'Create wireframes and interactive prototypes.',
    'Apply visual design systems and accessibility basics.',
    'Present a portfolio-ready product design project.',
  ],
  technologies: ['Figma', 'FigJam', 'Design Systems', 'WCAG Basics'],
  requirements: ['Basic computer skills.', 'No prior design experience is required.'],
  projects: [
    { title: 'Mobile banking app redesign', description: 'Create a sample user flow, wireframes, and a clickable prototype.' },
    { title: 'Portfolio case study', description: 'Present the design process and final decisions as a case study.' },
  ],
  certificateIncluded: true,
  certificate: { included: true, description: 'Sample completion certificate details for layout preview.' },
  recordingAccess: true,
  studyMaterialsIncluded: true,
  faqs: [
    { question: 'Is this a real course?', answer: 'No. This is a clearly marked demo course used to preview the course details page.' },
    { question: 'Do I need prior design experience?', answer: 'No prior design experience is required for this sample course.' },
    { question: 'How do I access the lessons?', answer: 'The Curriculum tab contains sample modules and lessons for preview.' },
  ],
  sections: [
    {
      id: 'demo-module-1',
      title: 'Research and UX Foundations',
      lessons: [
        { id: 'demo-lesson-1', title: 'Understanding user needs', description: 'Sample lesson description.', durationMinutes: 25, preview: true },
        { id: 'demo-lesson-2', title: 'Mapping a user journey', description: 'Sample lesson description.', durationMinutes: 35, preview: true },
      ],
    },
    {
      id: 'demo-module-2',
      title: 'Wireframes and Prototyping',
      lessons: [
        { id: 'demo-lesson-3', title: 'Low-fidelity wireframes', description: 'Sample lesson description.', durationMinutes: 40, preview: true },
        { id: 'demo-lesson-4', title: 'Building an interactive prototype', description: 'Sample lesson description.', durationMinutes: 45, preview: true },
      ],
    },
    {
      id: 'demo-module-3',
      title: 'Visual Design and Portfolio',
      lessons: [
        { id: 'demo-lesson-5', title: 'Design systems and accessibility', description: 'Sample lesson description.', durationMinutes: 50, preview: true },
        { id: 'demo-lesson-6', title: 'Presenting a case study', description: 'Sample lesson description.', durationMinutes: 30, preview: true },
      ],
    },
  ],
  progress: 0,
  enrolled: false,
  status: 'published',
};
