import Link from 'next/link'
import { formatDate, reviewedAt } from '../../../../lib/centralTexasDataCenters'
import styles from './Dashboard.module.css'

export default function DashboardHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.breadcrumb}><Link href='/apps'>Apps</Link><span>/</span><span>Infrastructure intelligence</span></div>
      <div className={styles.hero}>
        <div>
          <p className={styles.eyebrow}><span className={styles.signal} /> AUSTIN · SAN ANTONIO · TEMPLE · WACO</p>
          <h1>Central Texas<span>Data centers.</span></h1>
          <div className={styles.builtWith}>
            <p>Built with <Link href='/funnels/chatgpt-deployment'>ChatGPT</Link>. <span>Refreshed monthly.</span></p>
            <Link href='/funnels/chatgpt-deployment'>See what ChatGPT could build for your business <span aria-hidden='true'>↗</span></Link>
          </div>
          <p className={styles.intro}>Follow the infrastructure behind the region’s AI economy. Market fundamentals, campus activity, and the sources behind the numbers.</p>
        </div>
        <div className={styles.edition}>
          <span className={styles.editionLabel}>LAST UPDATED</span>
          <strong><time dateTime={reviewedAt}>{formatDate(reviewedAt)}</time></strong>
          <span>Monthly research refresh</span>
          <a href='#sources'>Sources & methodology <span aria-hidden='true'>↗</span></a>
        </div>
      </div>
      <nav className={styles.sectionNav} aria-label='Dashboard sections'>
        <a href='#market-capacity'>01 <span>Market overview</span></a>
        <a href='#map'>02 <span>Project explorer</span></a>
        <a href='#developments'>03 <span>Developments</span></a>
        <a href='#sources'>04 <span>Sources</span></a>
      </nav>
    </header>
  )
}
