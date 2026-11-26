import { Link } from 'react-router-dom';
import { useGame } from '../context/GameContext.jsx';
import { ICONS } from '../assets/pixels.js';
import Scene from '../components/three/Scene.jsx';
import Hexdump from '../components/ui/Hexdump.jsx';
import { Pane, Tlp } from '../components/ui/ui.jsx';
import MissionCard from '../components/ui/MissionCard.jsx';

const DST = '198.51.100.23';
const CAPTURE = [
  ['4410', '02.131', '10.0.3.3', DST, 'TCP', '52188 → 443 [ACK] Seq=1461 Len=1460', ''],
  ['4411', '02.149', '10.0.3.3', DST, 'TCP', '52188 → 443 [ACK] Seq=2921 Len=1460', ''],
  ['????', '??????', '10.0.3.3', DST, 'TCP', 'id=0x7f3a Seq=4381 Len=12, jamais capturé', 'gap'],
  ['4412', '03.204', '10.0.3.3', DST, 'TCP', '[TCP Previous segment not captured] Seq=4393', 'bad'],
  ['4413', '03.206', DST, '10.0.3.3', 'TCP', '[TCP Dup ACK 4411#1] 443 → 52188 Ack=4381', 'bad'],
];
const NONE = new Array(12).fill(null);

function Step({ n, title, children }) {
  return (
    <Pane title={n} className="step">
      <h3>{title}</h3>
      <p>{children}</p>
    </Pane>
  );
}

export default function Accueil() {
  const { scenario, playCine } = useGame();
  return (
    <main id="main">
      <div className="hero3d">
        <h1 className="sr">The Missing Packet</h1>
        <Scene type="hero" label="Titre en voxels : The Missing Packet, et un train de paquets avec un trou" />
        <div className="fade" />
        <div className="prompt">
          <div className="wrap">
            <span>
              $ ./open_case --id 0417
              <span className="caret" />
            </span>
            <span>
              <Tlp level="clear" />
            </span>
          </div>
        </div>
      </div>

      <div className="wrap">
        <div className="herob">
          <div className="hero-copy">
            <p className="sub">
              Cette nuit, un paquet réseau a disparu chez Defensys. Il manque 12 octets. Chaque preuve que vous trouvez
              en restaure un. Quand le paquet est complet, il dit qui a fait quoi.
            </p>
            <div className="row">
              <Link className="btn go" to="/briefing">
                Lancer l’enquête <kbd>↵</kbd>
              </Link>
              <Link className="btn" to="/a-propos">
                C’est quoi Hackademy ?
              </Link>
              <button type="button" className="btn" onClick={() => playCine('prologue')}>
                ▶ Voir le prologue
              </button>
            </div>
            <div className="stats">
              <span>
                <b>06</b>missions
              </span>
              <span>
                <b>24</b>octets à retrouver
              </span>
              <span>
                <b>08</b>cours interactifs
              </span>
              <span>
                <b>00</b>prérequis
              </span>
            </div>
          </div>
          <Pane title="capture_defensys.pcap" right="filtre : ip.id == 0x7f3a" className="flush">
            <div className="cap">
              <table>
                <thead>
                  <tr>
                    <th>No.</th>
                    <th>Temps</th>
                    <th>Source</th>
                    <th>Destination</th>
                    <th>Proto</th>
                    <th>Info</th>
                  </tr>
                </thead>
                <tbody>
                  {CAPTURE.map((r) => (
                    <tr key={r[0] + r[5]} className={r[6]}>
                      {r.slice(0, 6).map((c, i) => (
                        <td key={i}>{c}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '14px 10px', borderTop: '1px solid var(--line)', marginTop: 6, overflow: 'hidden' }}>
              <Hexdump header={scenario.header} found={NONE} tight flicker />
            </div>
          </Pane>
        </div>

        <section>
          <div className="sec-h">
            <div className="crumb"># parcours</div>
            <h2>Trois étapes, aucune leçon magistrale</h2>
          </div>
          <div className="pipe">
            $ briefing <i>|</i> enquete --actes=2 <i>|</i> riposte <i>|</i> verdict --tlp=red
          </div>
          <div className="grid g-3">
            <Step n="step_01" title="Lire le briefing">
              Le RSSI de Defensys vous confie le dossier dans un message signé. Vous savez ce qui manque et ce qu’on
              attend de vous.
            </Step>
            <Step n="step_02" title="Enquêter sur trois fronts">
              Journaux, message intercepté, chronologie. Chaque preuve restaure un octet du paquet, visible en
              permanence en haut de l’écran.
            </Step>
            <Step n="step_03" title="Rendre le rapport">
              Le paquet complet révèle le verdict. Vous repartez avec un rapport d’incident, un score et une progression
              sauvegardée.
            </Step>
          </div>
        </section>

        <section>
          <div className="sec-h">
            <div className="crumb"># ls -l ./missions/acte_1</div>
            <h2>Acte I : trois missions, un vrai outil par mission</h2>
          </div>
          <div className="grid g-3">
            <MissionCard
              to="/centre/mission-1"
              code="M01"
              level="Facile"
              perm="drwxr-x--- M01 journaux/ 4 octets"
              scene={<Scene type="bars" opts={{ data: scenario.logs, tags: [], mini: true }} />}
              title="Analyser les journaux"
              text="Parcourez auth.log comme avec less et marquez les lignes qui racontent l’intrusion."
              tool="outil réel : less + grep"
            />
            <MissionCard
              to="/centre/mission-2"
              code="M02"
              level="Moyen"
              perm="drwxr-x--- M02 decodage/ 4 octets"
              scene={<Scene type="layers" opts={{ n: 1, mini: true }} />}
              title="Décoder le message"
              text="Empilez les bonnes opérations pour lire ce que l’attaquant s’écrivait à lui-même."
              tool="outil réel : CyberChef"
            />
            <MissionCard
              to="/centre/mission-3"
              code="M03"
              level="Moyen"
              perm="drwxr-x--- M03 chronologie/ 4 octets"
              scene={<Scene type="chain" opts={{ chain: [null, null, null, null, null], mini: true }} />}
              title="Reconstituer l’attaque"
              text="Remettez les techniques dans l’ordre et situez chacune dans la chaîne d’attaque."
              tool="outil réel : MITRE ATT&CK"
            />
          </div>
        </section>

        <section>
          <div className="sec-h">
            <div className="crumb"># ls -l ./missions/acte_2</div>
            <h2>Acte II : remonter jusqu’à l’attaquant</h2>
            <p className="lead">
              Débloqué quand le paquet 0x7F3A est complet. Un second paquet à reconstituer, et un nom au bout.
            </p>
          </div>
          <div className="grid g-3">
            <MissionCard
              to="/centre/mission-4"
              code="M04"
              level="Moyen"
              perm="drwxr-x--- M04 hameconnage/ 4 octets"
              scene={<Scene type="voxel" opts={{ rows: ICONS.mail, color: 'amber', small: true }} />}
              title="Démasquer l’hameçonnage"
              text="Lisez les en-têtes du courriel qui a tout déclenché : domaine sosie, SPF, lien piégé."
              tool="outil réel : en-têtes mail"
            />
            <MissionCard
              to="/centre/mission-5"
              code="M05"
              level="Difficile"
              perm="drwxr-x--- M05 capture/ 4 octets"
              scene={<Scene type="voxel" opts={{ rows: ICONS.net, color: 'green', small: true }} />}
              title="Lire la capture réseau"
              text="Filtrez le trafic comme dans Wireshark et prouvez que le malware parle encore à son serveur."
              tool="outil réel : Wireshark"
            />
            <MissionCard
              to="/centre/mission-6"
              code="M06"
              level="Difficile"
              perm="drwxr-x--- M06 riposte/ 4 octets"
              scene={<Scene type="voxel" opts={{ rows: ICONS.fw, color: 'amber', small: true }} />}
              title="Confiner l’incident"
              text="Écrivez les règles de pare-feu et choisissez les bonnes mesures, sans détruire les preuves."
              tool="outil réel : iptables"
            />
          </div>
        </section>

        <section>
          <div className="sec-h">
            <div className="crumb"># ls ./bonus</div>
            <h2>Et quand vous bloquez, on vous apprend</h2>
          </div>
          <div className="grid g-3 feats">
            <Link to="/academie" className="feat">
              <b>Académie</b>
              <p>
                Huit cours de cinq minutes avec un labo interactif et un quiz. Deux erreurs sur une mission ? Le bon
                cours vous est proposé, et chaque quiz réussi rapporte un indice gratuit.
              </p>
              <small>./academie →</small>
            </Link>
            <Link to="/terminal" className="feat">
              <b>Terminal srv-03</b>
              <p>
                Un vrai shell sur la copie du serveur piraté : ls, grep, find, base64, whois… Six flags cachés, dont un
                pour les curieux.
              </p>
              <small>./terminal →</small>
            </Link>
            <Link to="/briefing" className="feat crisis">
              <b>Mode Crise</b>
              <p>
                Quinze minutes, pas d’indice, erreurs doublées. Tenez le délai et votre score est multiplié par 1,5,
                avec son propre classement.
              </p>
              <small>./briefing --mode=crise →</small>
            </Link>
          </div>
        </section>

        <section>
          <div className="sec-h">
            <div className="crumb"># man tlp</div>
            <h2>Ici, la couleur dit ce qu’on sait</h2>
            <p className="lead">
              Nous utilisons le Traffic Light Protocol, le code que les analystes s’échangent vraiment. Vous l’aurez
              appris sans vous en rendre compte.
            </p>
          </div>
          <div className="tlpgrid">
            <div>
              <Tlp level="clear" />
              <p>Information publique. Ce qui se lit sans précaution.</p>
            </div>
            <div>
              <Tlp level="green" />
              <p>Vérifié. Une preuve acquise, une action qui fait avancer.</p>
            </div>
            <div>
              <Tlp level="amber" />
              <p>Hypothèse. Un indice, un octet manquant, ce qu’il reste à prouver.</p>
            </div>
            <div>
              <Tlp level="red" />
              <p>Hostile. Une trace de l’attaquant ou un résultat confidentiel.</p>
            </div>
          </div>
        </section>

        <div className="cta">
          <div>
            <div className="h2">Le dossier #0417 est ouvert.</div>
            <p>Sans compte, votre partie reste sur cet appareil. Avec un compte, elle vous suit partout.</p>
          </div>
          <div className="row">
            <Link className="btn go" to="/briefing">
              Lancer l’enquête <kbd>↵</kbd>
            </Link>
            <Link className="btn" to="/acces">
              Créer un compte
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
