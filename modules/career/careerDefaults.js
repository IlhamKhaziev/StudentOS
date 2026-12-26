import i18n from '../../i18n';
import { uid } from '../../utils/id';
import { addDaysISO } from '../../utils/date';

// Демо-данные первого запуска на текущем языке интерфейса.
const tr = (key) => i18n.t(key);

export function getDefaultResume() {
  return {
    template: 'classic',
    accent: '#1c5e46',
    personal: {
      fullName: tr('career.demo.fullName'),
      position: tr('career.demo.position'),
      city: tr('career.demo.city'),
      email: 'student@example.com',
      phone: '+7 700 000 00 00',
      github: 'github.com/student-dev',
      linkedin: 'linkedin.com/in/student-dev',
      about: tr('career.demo.about'),
    },
    education: [{
      id: uid(), school: tr('career.demo.edu.school'), degree: tr('career.demo.edu.degree'),
      start: '2023', end: '2027', description: tr('career.demo.edu.description'),
    }],
    experience: [{
      id: uid(), company: tr('career.demo.exp.company'), role: tr('career.demo.exp.role'),
      start: '06.2025', end: '08.2025', description: tr('career.demo.exp.description'),
    }],
    projects: [{
      id: uid(), title: tr('career.demo.project.title'), description: tr('career.demo.project.description'),
      subject: '', link: 'github.com/student-dev/studentos', sourceTaskId: '',
    }],
    skills: tr('career.demo.skills').split('|'),
    languages: [
      { id: uid(), name: tr('career.demo.lang1'), level: 'native' },
      { id: uid(), name: tr('career.demo.lang2'), level: 'b2' },
    ],
    options: { projects: true, certificates: true },
  };
}

export function getDefaultApplications() {
  const mk = (n, status, daysAgo, link) => ({
    id: uid(),
    company: tr(`career.demo.app${n}.company`),
    position: tr(`career.demo.app${n}.position`),
    link,
    salary: tr(`career.demo.app${n}.salary`),
    date: addDaysISO(-daysAgo),
    status,
    stages: [{ id: uid(), status: 'applied', date: addDaysISO(-daysAgo), note: '' }],
    testLink: '', testDeadline: '', interviewNotes: '',
    notes: tr(`career.demo.app${n}.notes`),
    createdAt: new Date().toISOString(),
  });
  return [
    mk(1, 'interview', 6, 'https://example.com/jobs/frontend-intern'),
    mk(2, 'test', 3, 'https://example.com/careers/data-analyst'),
    mk(3, 'applied', 1, ''),
  ];
}
