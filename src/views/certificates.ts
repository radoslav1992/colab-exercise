/** Certificates: the learner's own and those they can make (/certificates), and one that anybody with its address sees (/certificate?id=…). */
import { COURSE_TITLE, examOfSubject, EXAMS, linkedInUrl, resultLabel, WHOLE_COURSE, type Certificate, type ExamKind } from '../../shared/exam.ts'
import { api } from '../api.ts'
import { LESSON_ORDER, TRACKS } from '../learn/content.ts'
import { getProgress } from '../learn/store.ts'
import { hrefFor, link } from '../router.ts'
import { certificateForm } from '../ui/certificate.ts'
import { button, el } from '../ui/dom.ts'
import { doodle, emptyState } from '../ui/doodle.ts'
import { icon } from '../ui/icons.ts'
import { plural } from '../ui/practice.ts'
import { Page } from './page.ts'

const DATE = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** What somebody did for it, in a sentence. */
function deed(certificate: Certificate): string {
  if (examOfSubject(certificate.subject)) return `${resultLabel(certificate.score ?? 0).toLowerCase()}, with ${certificate.score} of ${certificate.total} tasks right`
  return `finished all ${certificate.total} lessons`
}

export class CertificatesView extends Page {
  constructor() {
    super()
    document.title = 'Certificates · Mind to Code'
    void this.refresh()
  }

  protected async load(): Promise<Array<Node | null>> {
    const [{ certificates }, exams] = await Promise.all([api.certificates(), api.examStatus()])
    const has = new Set(certificates.map((certificate) => certificate.subject))
    const { lessons } = getProgress()
    const done = (slugs: string[]) => slugs.every((slug) => lessons[slug]?.completedAt)
    const ready = [
      ...Object.entries(exams.kinds).flatMap(([kind, state]) => (state.best !== null && !has.has(`exam-${kind}`) ? [{ subject: `exam-${kind}`, title: EXAMS[kind as ExamKind].title }] : [])),
      ...(done(LESSON_ORDER) && !has.has(WHOLE_COURSE) ? [{ subject: WHOLE_COURSE, title: COURSE_TITLE }] : []),
      ...TRACKS.filter((track) => done(track.lessons) && !has.has(track.id)).map((track) => ({ subject: track.id, title: track.title })),
    ]
    const closest = TRACKS.map((track) => ({ track, left: track.lessons.filter((slug) => !lessons[slug]?.completedAt).length }))
      .filter(({ left }) => left > 0)
      .sort((a, b) => a.left - b.left)[0]
    return [
      el('h1', {}, ['Certificates']),
      el('p', { class: 'learn-lead' }, ['Finish every lesson of a track or pass an exam, and you can make a certificate. They are free.']),
      certificates.length
        ? el('ul', { class: 'certificate-list' }, certificates.map((certificate) => el('li', {}, [icon('award'), el('div', {}, [link({ view: 'certificate', id: certificate.id }, certificate.title), el('small', {}, [`${certificate.name}, ${DATE.format(certificate.issuedAt)}`])])])))
        : ready.length
          ? null
          : emptyState('no-assignments', closest ? `No certificate yet. The nearest one: ${plural(closest.left, 'lesson')} left in “${closest.track.title}”.` : 'No certificate yet.'),
      ready.length ? el('h2', {}, ['Ready for you']) : null,
      ...ready.map(({ subject, title }) => el('details', { class: 'intro certificate-ready' }, [el('summary', {}, [icon('award'), title, icon('chevron')]), el('div', { class: 'intro-body' }, [certificateForm(subject)])])),
      el('p', { class: 'form-buttons' }, [link({ view: 'exam' }, 'Exams', 'button'), link({ view: 'learn' }, 'Lessons', 'button')]),
    ]
  }
}

export class CertificateView extends Page {
  constructor(private readonly id: string) {
    super()
    document.title = 'Certificate · Mind to Code'
    void this.refresh()
  }

  protected async load(): Promise<Array<Node | null>> {
    const { certificate, mine } = await api.certificate(this.id)
    document.title = `${certificate.title}, ${certificate.name} · Mind to Code`
    const exam = examOfSubject(certificate.subject)
    const paper = el('article', { class: 'certificate' }, [
      el('p', { class: 'certificate-site' }, [doodle('mark'), 'Mind to Code']),
      el('p', {}, ['This certifies that']),
      el('p', { class: 'certificate-name' }, [certificate.name]),
      el('p', {}, [exam ? 'took the' : 'completed']),
      el('h1', {}, [certificate.title]),
      el('p', { class: 'certificate-deed' }, [`${deed(certificate).replace(/^./, (c) => c.toUpperCase())}.`]),
      el('footer', {}, [
        el('span', {}, [DATE.format(certificate.issuedAt)]),
        el('span', {}, [exam ? 'Taken online, without supervision' : 'Self-paced lessons, checked step by step']),
        el('span', {}, [`No. ${certificate.id}`]),
      ]),
    ])
    const said = el('span', { class: 'share-said' })
    said.setAttribute('role', 'status')
    const address = new URL(hrefFor({ view: 'certificate', id: certificate.id }), window.location.origin).href
    const linkedIn = el('a', { class: 'button primary', href: linkedInUrl(certificate, address), target: '_blank', rel: 'noopener noreferrer' }, ['Add to your LinkedIn profile'])
    const tools = mine
      ? [
          el('p', { class: 'form-buttons no-print' }, [
            linkedIn,
            button('Copy the address', () => {
              navigator.clipboard.writeText(address).then(
                () => (said.textContent = 'Copied.'),
                () => (said.textContent = address),
              )
            }),
            button('Print or save as PDF', () => window.print()),
            said,
          ]),
          el('details', { class: 'intro no-print' }, [
            el('summary', {}, ['Change the name', icon('chevron')]),
            el('div', { class: 'intro-body' }, [certificateForm(certificate.subject, 'Save the name', certificate.name, () => void this.refresh())]),
          ]),
          el('p', { class: 'no-print certificate-public' }, ['Anybody with the address of this page can see it. Deleting your account deletes it too.']),
        ]
      : [el('p', { class: 'form-buttons no-print' }, [link({ view: 'learn' }, 'Learn Python and AI yourself, free', 'button primary')])]
    return [paper, ...tools]
  }
}
