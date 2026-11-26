import { describe, expect, it } from 'vitest';
import { compileFilter } from './pcapFilter.js';

const F = [
  [
    3,
    '23:45:41.880',
    '10.0.3.3',
    '10.0.0.53',
    'DNS',
    82,
    'Standard query A cdn-update.defensys-it.com',
    { id: '0x7e14', sp: 50117, dp: 53 },
  ],
  [
    6,
    '23:46:58.001',
    '10.0.3.3',
    '198.51.100.23',
    'TCP',
    66,
    '52201 → 443 [SYN]',
    { id: '0x7f33', sp: 52201, dp: 443, flags: 'SYN' },
  ],
  [
    12,
    '23:47:03.512',
    '10.0.3.3',
    '198.51.100.23',
    'TCP',
    1514,
    '[TCP Retransmission]',
    { id: '0x7f3a', sp: 52201, dp: 443, flags: 'PSH,ACK', retrans: true },
  ],
  [
    14,
    '23:50:12.004',
    '10.0.3.3',
    '198.51.100.23',
    'HTTP',
    248,
    'GET /cdn/pixel.gif',
    { id: '0x7f52', sp: 52244, dp: 8080, flags: 'PSH,ACK', ua: 'nyx-agent/0.7' },
  ],
  [20, '23:53:40.550', '10.0.3.3', '10.0.0.255', 'ARP', 42, 'Who has 10.0.3.1?', { id: '—' }],
];
const run = (f) => F.filter(compileFilter(f)).map((x) => x[0]);

describe('filtres de capture (mission 5)', () => {
  it('filtre vide : tout passe', () => expect(run('')).toEqual([3, 6, 12, 14, 20]));
  it('protocoles', () => {
    expect(run('dns')).toEqual([3]);
    expect(run('tcp')).toEqual([6, 12, 14]);
    expect(run('arp')).toEqual([20]);
  });
  it('adresses, ports et identifiant IP', () => {
    expect(run('ip.addr == 198.51.100.23')).toEqual([6, 12, 14]);
    expect(run('tcp.port == 8080')).toEqual([14]);
    expect(run('ip.id == 0x7f3a')).toEqual([12]);
    expect(run('udp.port == 53')).toEqual([3]);
  });
  it('drapeaux TCP et retransmission', () => {
    expect(run('tcp.flags.syn == 1')).toEqual([6]);
    expect(run('tcp.analysis.retransmission')).toEqual([12]);
  });
  it('opérateurs logiques, négation, parenthèses et contains', () => {
    expect(run('ip.dst == 198.51.100.23 && !http')).toEqual([6, 12]);
    expect(run('dns or arp')).toEqual([3, 20]);
    expect(run('!(tcp || dns)')).toEqual([20]);
    expect(run('frame contains "nyx"')).toEqual([14]);
    expect(run('http.user_agent contains nyx')).toEqual([14]);
    expect(run('frame.len > 1000')).toEqual([12]);
  });
  it('erreurs lisibles', () => {
    expect(() => compileFilter('ip.adr == 1')).toThrow(/Champ inconnu/);
    expect(() => compileFilter('(dns')).toThrow(/Parenthèse/);
    expect(() => compileFilter('tcp.port ==')).toThrow(/Valeur manquante/);
    expect(() => compileFilter('banane')).toThrow(/ni un protocole/);
  });
});
