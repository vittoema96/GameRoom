import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

/**
 * Avvia il gioco per i telefoni sulla stessa rete Wi-Fi. Passa al server l'indirizzo di rete di questo computer, così il QR
 * porta lì anche quando la pagina è aperta da localhost.
 */
const PORT = 8787;

/** Prima le schede di rete vere (en0, wlan0, Wi-Fi…), poi il resto: una VPN o Docker non si raggiungono dai telefoni. */
const rank = name => (/^(en|eth|wl|wi-?fi)/i.test(name) ? 0 : 1);
const [address] = Object.entries(networkInterfaces())
  .flatMap(([name, list]) => list.filter(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map(a => ({ name, ip: a.address })))
  .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name, 'en', { numeric: true }));

const args = ['wrangler', 'dev', '--ip', '0.0.0.0', '--port', String(PORT), '--var', 'DEBUG:1'];
if (address) {
  const url = `http://${address.ip}:${PORT}`;
  args.push('--var', `LAN:${url}`);
  console.log(`\nSu questo computer: http://localhost:${PORT}\nSugli altri telefoni, stesso Wi-Fi: ${url}\n`);
} else {
  console.log('\nNessuna rete trovata: collega il computer al Wi-Fi e riavvia.\n');
}
spawn('npx', args, { stdio: 'inherit', shell: process.platform === 'win32' }).on('exit', code => process.exit(code ?? 0));
