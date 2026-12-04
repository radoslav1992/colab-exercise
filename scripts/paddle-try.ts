/**
 * Make one checkout with Paddle, the way the site does when somebody presses Subscribe, and print
 * its address. For checking the API key, the price and the default payment link before opening the
 * site to buyers (README: "AI drafts and the paid plan"). Nothing is charged: a transaction is a
 * basket, and nobody pays until somebody opens the address and pays. The site's database is not
 * touched.
 *
 *   PADDLE_API_KEY=... PADDLE_PRICE_ID=pri_... PADDLE_ENVIRONMENT=sandbox APP_URL=https://your-site.example npm run paddle:try
 *
 * (PADDLE_WEBHOOK_SECRET and PADDLE_CLIENT_TOKEN are not used here, but the site needs them.)
 */
import { paddleFromEnv } from '../server/settings.ts'

const env = { ...process.env }
env.PADDLE_WEBHOOK_SECRET ||= 'not used here'
env.PADDLE_CLIENT_TOKEN ||= 'not used here'
const paddle = paddleFromEnv(env)
const site = (env.APP_URL ?? '').trim().replace(/\/+$/, '')
if (!paddle || !site.startsWith('https://')) {
  console.error('Set PADDLE_API_KEY, PADDLE_PRICE_ID and APP_URL (https://...), and PADDLE_ENVIRONMENT=sandbox for test payments.')
  process.exit(1)
}
try {
  // A made-up account id: the transaction belongs to nobody, and Paddle's notices for it would be ignored by the site.
  const url = await paddle.createCheckout('abcdefghij0123456789', `${site}/checkout`)
  console.log(`Paddle ${paddle.settings.sandbox ? 'sandbox' : 'LIVE'} made a checkout:\n  ${url}`)
  console.log(`It should be on ${site}/checkout. If it is on another address, the default payment link in Paddle is not set to that page.`)
} catch (err) {
  console.error(`No checkout: ${(err as Error).message}`)
  process.exit(1)
}
