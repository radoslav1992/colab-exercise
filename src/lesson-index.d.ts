/** Made from /lessons when the site is built (vite.config.ts, lessonIndex). */
declare module 'virtual:lesson-index' {
  const index: import('./learn/types.ts').LessonInfo[]
  export default index
}
