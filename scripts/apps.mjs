export const APPS = [
  { name: 'songmaker', copy: [{ from: 'dist', to: '.' }] },
  { name: 'arpeggios', copy: [{ from: 'index.html' }, { from: 'dist' }, { from: 'audio' }] },
  { name: 'pianoroll', copy: [{ from: 'index.html' }, { from: 'dist' }, { from: 'midi' }] },
]
