/**
 * Filtres d'affichage façon Wireshark, pour la mission 5.
 *
 *   compileFilter('ip.addr == 198.51.100.23 && !dns') → (frame) => boolean
 *
 * Grammaire :  expr := terme ((&& | and | || | or) terme)*
 *              terme := (! | not) terme | ( expr ) | champ op valeur | champ | protocole
 *              op := == != > < >= <= contains
 * Lève une erreur lisible (en français) si le filtre est invalide.
 */

/** Trame [n°, heure, source, destination, protocole, longueur, info, détails] → champs filtrables. */
export function fieldsOf(f) {
  const [no, time, src, dst, proto, len, info, d = {}] = f;
  const flags = (d.flags || '').split(',');
  const isTcp = ['TCP', 'TLS', 'HTTP', 'SSH'].includes(proto);
  const isUdp = ['DNS', 'NTP'].includes(proto);
  return {
    'frame.number': no,
    'frame.len': len,
    'frame.time': time,
    'ip.src': src,
    'ip.dst': dst,
    'ip.addr': [src, dst],
    'ip.id': d.id && d.id !== '—' ? parseInt(d.id, 16) : null,
    'tcp.srcport': isTcp ? d.sp : null,
    'tcp.dstport': isTcp ? d.dp : null,
    'tcp.port': isTcp ? [d.sp, d.dp] : null,
    'udp.port': isUdp ? [d.sp, d.dp] : null,
    'tcp.flags.syn': isTcp ? (flags.includes('SYN') ? 1 : 0) : null,
    'tcp.flags.ack': isTcp ? (flags.includes('ACK') ? 1 : 0) : null,
    'tcp.flags.push': isTcp ? (flags.includes('PSH') ? 1 : 0) : null,
    'tcp.analysis.retransmission': d.retrans ? 1 : null,
    'http.user_agent': d.ua || null,
    'dns.qry.name': proto === 'DNS' ? (info.match(/A ([\w.-]+)$/)?.[1] ?? null) : null,
    _protos: new Set(
      [proto.toLowerCase(), isTcp && 'tcp', isUdp && 'udp', proto !== 'ARP' && 'ip', 'frame'].filter(Boolean),
    ),
    _text: f.slice(0, 7).join(' ') + ' ' + JSON.stringify(d),
  };
}

export const FIELDS = [
  'frame.number',
  'frame.len',
  'ip.addr',
  'ip.src',
  'ip.dst',
  'ip.id',
  'tcp.port',
  'tcp.srcport',
  'tcp.dstport',
  'udp.port',
  'tcp.flags.syn',
  'tcp.flags.ack',
  'tcp.flags.push',
  'tcp.analysis.retransmission',
  'http.user_agent',
  'dns.qry.name',
];
const PROTOCOLS = ['frame', 'ip', 'tcp', 'udp', 'dns', 'http', 'tls', 'ssh', 'arp', 'ntp'];

function tokenize(src) {
  const out = [];
  const re = /\s*(&&|\|\||==|!=|>=|<=|[()!<>]|"(?:[^"\\]|\\.)*"|[\w.:-]+)/y;
  let m;
  let pos = 0;
  while (pos < src.length) {
    re.lastIndex = pos;
    m = re.exec(src);
    if (!m) {
      if (/^\s*$/.test(src.slice(pos))) break;
      throw new Error(`Caractère inattendu : « ${src.slice(pos).trim()[0]} »`);
    }
    out.push(m[1]);
    pos = re.lastIndex;
  }
  return out;
}

const toValue = (raw) => {
  if (raw.startsWith('"')) return raw.slice(1, -1);
  if (/^0x[0-9a-f]+$/i.test(raw)) return parseInt(raw, 16);
  if (/^\d+$/.test(raw)) return Number(raw);
  return raw;
};

function compare(actual, op, expected) {
  if (actual === null || actual === undefined) return false;
  if (Array.isArray(actual)) return actual.some((a) => compare(a, op, expected));
  if (op === 'contains') return String(actual).toLowerCase().includes(String(expected).toLowerCase());
  const a = typeof expected === 'number' ? Number(actual) : String(actual).toLowerCase();
  const e = typeof expected === 'number' ? expected : String(expected).toLowerCase();
  switch (op) {
    case '==':
      return a === e;
    case '!=':
      return a !== e;
    case '>':
      return a > e;
    case '<':
      return a < e;
    case '>=':
      return a >= e;
    case '<=':
      return a <= e;
    default:
      return false;
  }
}

export function compileFilter(src) {
  const text = (src || '').trim();
  if (!text) return () => true;
  const toks = tokenize(text);
  let i = 0;
  const peek = () => toks[i];
  const next = () => toks[i++];

  function expr() {
    let left = term();
    while (['&&', 'and', '||', 'or'].includes(peek())) {
      const op = next();
      const right = term();
      const l = left;
      left = op === '&&' || op === 'and' ? (f) => l(f) && right(f) : (f) => l(f) || right(f);
    }
    return left;
  }

  function term() {
    const t = next();
    if (t === undefined) throw new Error('Filtre incomplet.');
    if (t === '!' || t === 'not') {
      const inner = term();
      return (f) => !inner(f);
    }
    if (t === '(') {
      const inner = expr();
      if (next() !== ')') throw new Error('Parenthèse fermante manquante.');
      return inner;
    }
    const name = t.toLowerCase();
    if (['==', '!=', '>', '<', '>=', '<=', 'contains'].includes(peek())) {
      const op = next();
      const raw = next();
      if (raw === undefined) throw new Error(`Valeur manquante après « ${op} ».`);
      const value = toValue(raw);
      if (name === 'frame' && op === 'contains')
        return (f) => f._text.toLowerCase().includes(String(value).toLowerCase());
      if (!FIELDS.includes(name)) throw new Error(`Champ inconnu : « ${t} ».`);
      return (f) => compare(f[name], op, value);
    }
    if (FIELDS.includes(name)) return (f) => f[name] !== null && f[name] !== undefined && f[name] !== 0;
    if (PROTOCOLS.includes(name)) return (f) => f._protos.has(name);
    throw new Error(`« ${t} » n’est ni un protocole ni un champ connu.`);
  }

  const fn = expr();
  if (i < toks.length) throw new Error(`Élément en trop : « ${toks[i]} ».`);
  return (frame) => fn(fieldsOf(frame));
}
