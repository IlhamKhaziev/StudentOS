import i18n from '../../i18n';

const tr = (key) => i18n.t(key);
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();

// Идентификаторы демо-данных фиксированы, чтобы ссылки заметок на папки не терялись между запусками.
export function getDefaultFolders() {
  const created = new Date().toISOString();
  const f = (id, parentId, name) => ({ id, parentId, name, createdAt: created });
  return [
    f('demo-sem1', null, tr('files.demo.semester')),
    f('demo-math', 'demo-sem1', tr('files.demo.subject1')),
    f('demo-math-lec', 'demo-math', tr('files.types.lectures')),
    f('demo-math-prac', 'demo-math', tr('files.types.practice')),
    f('demo-prog', 'demo-sem1', tr('files.demo.subject2')),
    f('demo-prog-lec', 'demo-prog', tr('files.types.lectures')),
    f('demo-prog-lab', 'demo-prog', tr('files.types.labs')),
  ];
}

export function getDefaultNotes() {
  return [
    {
      id: 'demo-note-1',
      title: tr('files.demo.note1.title'),
      body: tr('files.demo.note1.body'),
      folderId: 'demo-math-lec',
      tags: [tr('files.demo.note1.tag1'), tr('files.demo.note1.tag2')],
      createdAt: hoursAgo(30),
      updatedAt: hoursAgo(26),
    },
    {
      id: 'demo-note-2',
      title: tr('files.demo.note2.title'),
      body: tr('files.demo.note2.body'),
      folderId: 'demo-math',
      tags: [tr('files.demo.note2.tag1')],
      createdAt: hoursAgo(20),
      updatedAt: hoursAgo(5),
    },
    {
      id: 'demo-note-3',
      title: tr('files.demo.note3.title'),
      body: tr('files.demo.note3.body'),
      folderId: 'demo-prog-lab',
      tags: [tr('files.demo.note3.tag1'), tr('files.demo.note3.tag2')],
      createdAt: hoursAgo(10),
      updatedAt: hoursAgo(2),
    },
  ];
}

export const STANDARD_TYPE_KEYS = ['lectures', 'practice', 'labs'];
