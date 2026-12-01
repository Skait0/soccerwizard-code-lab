/* Each bookie in its own wordmark, as on the site (Skypredict lib/pages.js MARK). */
import type { BookKey } from "../src/converter/types.ts";

export function Mark({ book }: { book: BookKey }) {
  switch (book) {
    case "sporty": return <span className="sbm">SportyBet</span>;
    case "bet9ja": return <span className="b9m"><span className="b9r">bet</span><span className="b9g">9ja</span></span>;
    case "betking": return <span className="bkm">Bet<span className="bkg">King</span></span>;
    case "betpawa": return <span className="bwm">bet<span className="bwp">Pawa</span></span>;
    case "onexbet": return <span className="xbm">1X<span className="xbb">BET</span></span>;
    case "bet22": return <span className="tbm"><span className="tbr">2</span><span className="tbt">2</span>BET</span>;
    case "paripesa": return <span className="ppm">PARIPESA</span>;
    case "betway": return <span className="wym">betway</span>;
    case "msport": return <span className="mpm">MSPORT</span>;
    case "betika": return <span className="btkm">Betika</span>;
    case "sportpesa": return <span className="spkm">SportPesa</span>;
  }
}
