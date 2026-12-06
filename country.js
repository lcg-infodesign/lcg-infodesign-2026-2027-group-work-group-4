// 1. set up e variabili universali 

let csvPath = 'assets/wid_panel_2000_2024.csv';

// colori: 4 sfumature per ogni continente (dalla più chiara alla più scura)
let palette = {
  'Africa':        ['#FFE3BE', '#FFC77E', '#D18726', '#8D550C'],
  'Asia':          ['#FFBF94', '#ED8A61', '#D96132', '#D14A28'],
  'Europe':        ['#E7ECFF', '#90A5EB', '#4C65B9', '#2A3C7A'],
  'North America': ['#E3F5E1', '#B3D8AD', '#72B768', '#428739'],
  'Oceania':       ['#F3DBFF', '#D08DF4', '#9F4CCB', '#620F8E'],
  'South America': ['#FFDEF4', '#FDAAE1', '#ED5DBD', '#BF218A']
};

// le 4 barre dall'alto in basso: scritta a sinistra e colonna del csv
// (il 9% non è una colonna del csv: lo calcoliamo in readData)
let groups = [
  { label: '1%',  key: 'avg_posttax_usd_top1' },
  { label: '9%',  key: 'avg_posttax_usd_top9' },
  { label: '40%', key: 'avg_posttax_usd_middle40' },
  { label: '50%', key: 'avg_posttax_usd_bottom50' }
];

// colonne del csv con le quote di reddito totale (servono per la torta)
let shareKeys = ['share_posttax_bottom50', 'share_posttax_middle40', 'share_posttax_top10', 'share_posttax_top1'];

// la legenda della torta, dall'alto in basso
// shareIndex = posizione del gruppo nella lista che restituisce pieShares()
let legendGroups = [
  { name: 'top 1%',     shareIndex: 3 },
  { name: 'top 9%',     shareIndex: 2 },
  { name: 'middle 40%', shareIndex: 1 },
  { name: 'bottom 50%', shareIndex: 0 }
];

// spazi attorno al grafico (in pixel)
let marginLeft = 80;     // a sinistra ci sono i numeri dell'asse
let marginRight = 210;   // a destra c'è il testo "Average income overall"
let marginTop = 50;      // sopra: ci sta il valore della linea più alta
let marginBottom = 44;

// aspetto delle barre
let barShare = 0.55;  // quanto è alta una barra rispetto allo spazio che avrebbe
let rowSpread = 0.9; // distanza tra una barra e la successiva
let padTop = 0.09;  // spazio a sinistra della prima linea (frazione della LARGHEZZA del canvas: 0.09 = 9%)
let padBottom = 0.09;  // spazio a destra dell'ultima linea (frazione della larghezza del canvas)
let shadowX = 4; // ombra delle barre: verso destra
let shadowY = 4; // ombra delle barre: verso il basso
let lineShare = 0.05; // spessore della linea (frazione di colW)
let dotShare = 0.3;  // diametro del cerchio (frazione di colW)
let lineH = 0;       // spessore della linea in pixel (calcolato da calcLayout)
let dotD = 0;        // diametro del cerchio in pixel (calcolato da calcLayout)
let panelGap = 36;  // spazio tra il riquadro TOTAL INCOME e le due linee (sopra: l'header, sotto: la linea degli anni)
let padTopMin = 0.035; // spazio minimo tra la cima delle linee verticali e la prima barra, quando il testo in alto preme (frazione dell'altezza)
let subtitleMargin = 0.01; // respiro minimo tra il testo "Average income overall" e il titolo sopra (frazione dell'altezza)
let overallWeight = 2; // spessore della linea dell'income medio (era 3)
let overallAlpha = 100; // trasparenza della linea dell'income medio, da 0 (invisibile) a 255 (piena)

// METRICA, come nell'index: 'usd' = reddito medio in dollari, 'times' = quante volte il 50% piu' povero (che vale sempre 1x)
// la scelta viene dall'index (sessionStorage) e si puo' cambiare con i due bottoni sotto il titolo
let metric = 'times';
let metricDescriptions = {
  times: 'How many times more each group earns than the bottom 50% (always 1x).',
  usd: 'Average post-tax income of each group, in USD.'
};
let usdButton, timesButton, modeDesc;

// dati del paese
let iso; // codice del paese (per esempio "IT")
let allCountries = []; // tutti i paesi del csv { name, iso }, per la ricerca
let years = []; // anni disponibili, in ordine
let rows = {}; // rows[anno] = tutti i valori di quell'anno
let countryName = '';
let continentName = '';
let yearIndex = 0;// posizione dell'anno scelto dentro "years"

// scala del grafico (calcolata da chooseScale)
let scaleMax = 1; // valore a cui arriva l'asse
let tickStep = 1;  // distanza tra una linea verticale e la successiva

// valori animati: si avvicinano un po' alla volta a quelli veri
let shown = [0, 0, 0, 0];
let shownOverall = 0;

// misure dell'istogramma (calcolate a ogni fotogramma da calcLayout)
let colW = 0;          // larghezza dello spazio di una linea (era barH)
let colGap = 0;        // distanza tra due linee (era rowH)
let startX = 0;        // x della prima linea (era startY)
let gridLeft = 0;      // x dove iniziano le linee orizzontali (era chartTop)
let gridRight = 0;     // x dove finiscono le linee orizzontali (era chartBottom)

// pezzi della pagina html (sono p5.Element, trovati con select())
// se serve l'elemento html "vero" si usa .elt (es. scrollBox.elt)
let yearBar, scrollBox, countryTitle, searchBox, searchInput;
let subtitleBox;       // il testo "Average income overall: ..."
let subtitleLeft = 0;  // posizione a riposo del testo (x)
let subtitleGap = 0;   // distanza a riposo tra il testo e la cima del grafico
let chartLeft = 0;     // x del grafico sulla pagina
let lastSubtitle = ''; // ultimo testo scritto (per riscrivere solo se cambia)

// riquadro TOTAL INCOME (la struttura sta in country.html, qui lo troviamo e lo riempiamo)
let panel, panelHead, panelInfo, panelInfoButton, panelCaption, pieBox;
let legendDots = [];   // i 4 pallini colorati della legenda
let legendTexts = [];  // le 4 frasi della legenda
let panelReady = false; // diventa true quando il riquadro è pronto (serve a windowResized)

// 2. SETUP E LETTURA DEI DATI

// "async" + "await": setup aspetta che il csv e i font siano pronti
async function setup() {
  noCanvas(); // il canvas lo creiamo più avanti, quando i dati sono pronti

  // prende gli elementi html che ci servono
  // select('#nome') al posto di document.getElementById('nome'), selectAll('.classe') per averne più d'uno
  usdButton = select('#usdButton');
  timesButton = select('#timesButton');
  modeDesc = select('#modeDesc');
  try {
    let saved = sessionStorage.getItem('metric');
    if (saved == 'usd' || saved == 'times') metric = saved;
  } catch (e) {}
  applyMetricUI();
  usdButton.mousePressed(function () { setMetric('usd'); });
  timesButton.mousePressed(function () { setMetric('times'); });

  yearBar = select('#yearBar');
  scrollBox = select('#scrollBox');
  countryTitle = select('#countryName');
  subtitleBox = select('#subtitle');
  panel = select('#gdpPanel');
  panelHead = select('#gdpHead');
  panelInfo = select('#gdpInfoBox');
  panelInfoButton = select('#gdpInfoButton');
  panelCaption = select('#gdpCaption');
  pieBox = select('#gdpPie');
  legendDots = selectAll('.gdp-dot');
  legendTexts = selectAll('.gdp-legend-text');

  panelInfoButton.mouseClicked(toggleGdpInfo);

  // legge il codice del paese dall'indirizzo: country.html?c=IT&y=2020
  // getURLParams() al posto di new URLSearchParams(location.search): restituisce una scatola { c: 'IT', y: '2020' }
  let params = getURLParams();
  iso = params.c;

  let lines = await loadStrings(csvPath);
  readData(lines);
  setupSearch(); // dopo readData: serve la lista dei paesi (e funziona anche nella pagina NOT FOUND)

  // se non ci sono anni, il paese non esiste nel csv
  if (years.length == 0) {
    countryTitle.html('NOT FOUND'); // .html(testo) al posto di .textContent = testo
    return;
  }

  chooseScale();

  // anno scelto (y nell'indirizzo); se non esiste usa l'ultimo
  let wantedYear = float(params.y);
  yearIndex = years.indexOf(wantedYear); // indexOf resta quello di javascript: p5 non ha un equivalente
  if (yearIndex < 0) yearIndex = years.length - 1;

  countryTitle.html(countryName.toUpperCase()); // toUpperCase non ha equivalenti in p5
  select('title').html('PAY DAY - ' + countryName); // il titolo della scheda del browser: select('title') al posto di document.title
  updateSubtitle();
  drawYearBar();

  await document.fonts.ready; // aspetta che i font siano caricati (p5 non ha un equivalente)
  fitCountryTitle();          // i font sono pronti: ora si puo' misurare il nome

  // scrollBox.width e scrollBox.height sono le misure p5 della scatola (come clientWidth/clientHeight, perché #scrollBox non ha bordi)
  // si riseleziona dopo i font: il titolo cambia altezza quando Unbounded è caricato, e con lui l'altezza di #scrollBox
  scrollBox = select('#scrollBox');
  createCanvas(scrollBox.width, scrollBox.height).parent('chartBox');
  setupSubtitle();
  setupPanel();
  panelReady = true;
}

// quando la finestra cambia dimensione, adattiamo canvas e riquadro
function windowResized() {
  fitCountryTitle();
  if (panelReady == false) return; // la pagina non è ancora pronta
  scrollBox = select('#scrollBox'); // width e height di p5 sono la misura del momento della select(): si riseleziona per averle aggiornate
  resizeCanvas(scrollBox.width, scrollBox.height);
  placePanel();
}

// il csv usa la virgola per i decimali (0,1886): la trasformiamo in punto e poi in numero
// str() e float() di p5 al posto di String() e parseFloat()
function toNumber(text) {
  return float(str(text).replace(',', '.'));
}

// legge il csv e tiene solo le righe del paese scelto
function readData(lines) {
  let header = lines[0].split(';'); // nomi delle colonne (split() di p5 non esiste in p5 v2: si usa .split di javascript)
  let seenIso = {};  // codici paese già salvati in allCountries

  for (let n = 1; n < lines.length; n++) { // si parte da 1: la riga 0 è l'intestazione
    if (lines[n] == '') continue;

    // mette i valori della riga in una scatola con i nomi delle colonne
    // così possiamo scrivere row.year invece di contare le colonne
    let fields = lines[n].split(';');
    let row = {};
    for (let c = 0; c < header.length; c++) {
      row[header[c]] = fields[c];
    }

    // ricorda ogni paese una volta sola (per la ricerca)
    if (seenIso[row.iso2] == undefined) {
      seenIso[row.iso2] = true;
      allCountries.push({ name: row.country_name, iso: row.iso2 });
    }

    if (row.iso2 != iso) continue; // non è il nostro paese: salta

    let year = float(row.year); //converte l'anno in numero
    years.push(year);
    countryName = row.country_name;
    continentName = row.continent;

    // salva i redditi medi dei gruppi
    rows[year] = {};
    for (let g = 0; g < groups.length; g++) {
      rows[year][groups[g].key] = toNumber(row[groups[g].key]);
    }

    // il top 10% contiene già il top 1%, quindi la media del 9% è:
    // (10% * media top10 - 1% * media top1) / 9%
    let top10 = toNumber(row.avg_posttax_usd_top10);
    let top1 = rows[year].avg_posttax_usd_top1;
    rows[year].avg_posttax_usd_top10 = top10; // serve per l'income medio
    rows[year].avg_posttax_usd_top9 = (0.10 * top10 - 0.01 * top1) / 0.09;

    // salva le quote di reddito totale (per la torta)
    for (let k = 0; k < shareKeys.length; k++) {
      rows[year][shareKeys[k]] = toNumber(row[shareKeys[k]]);
    }

    // popolazione del paese (serve per il reddito totale)
    rows[year].population = toNumber(row.population);
  }

  // sort() resta quello di javascript: in p5 v2 sort() non esiste più
  years.sort(function (a, b) { return a - b; }); // dal più piccolo al più grande
  allCountries.sort(function (a, b) { return a.name.localeCompare(b.name); }); // in ordine alfabetico
}

// l'asse arriva al valore più alto dell'1% (di tutti gli anni) più un po' di margine
function chooseScale() {
  let highest = 0;
  for (let i = 0; i < years.length; i++) {
    let value = metricValue(rows[years[i]], 'avg_posttax_usd_top1');
    if (isFinite(value) && value > highest) highest = value; // se manca il dato (NaN) il confronto è falso e lo salta; max() di p5 invece darebbe NaN
  }
  scaleMax = highest * 1.1;

  // distanza "tonda" tra le linee (1, 2, 5, 10 volte una potenza di 10), al massimo 6 linee
  // log() di p5 è il logaritmo naturale: log(x) / log(10) è il logaritmo in base 10
  // può sbagliare di un soffio (2.9999 invece di 3), quindi si aggiunge un pezzettino piccolissimo prima di floor()
  let power = pow(10, floor(log(scaleMax / 5) / log(10) + 0.000001));
  let steps = [1, 2, 5, 10];
  tickStep = steps[3] * power;
  for (let i = 0; i < steps.length; i++) {
    if (scaleMax / (steps[i] * power) <= 6) {
      tickStep = steps[i] * power;
      break;
    }
  }
}

// 3. FUNZIONI DI AIUTO

// valore nella metrica scelta: dollari, oppure "volte" il 50% piu' povero
function metricValue(r, key) {
  if (metric == 'times') return r[key] / r.avg_posttax_usd_bottom50;
  return r[key];
}

// reddito medio di tutto il paese nella metrica scelta
function overallValue() {
  if (metric == 'times') return overallAverage() / rows[years[yearIndex]].avg_posttax_usd_bottom50;
  return overallAverage();
}

// moltiplicatore scritto bene: 4.8 resta "4.8x", 46.09 diventa "46x" (come nell'index)
function formatTimes(n) {
  if (n < 10) return nf(n, 0, 1) + 'x';
  return round(n) + 'x';
}

// cambia metrica (chiamata dai due bottoni)
function setMetric(name) {
  if (name == metric) return;
  metric = name;
  try { sessionStorage.setItem('metric', name); } catch (e) {}
  applyMetricUI();
  if (years.length == 0) return; // pagina "paese non trovato": niente grafico

  // le barre scivolano da una scala all'altra: si converte la posizione attuale nella nuova scala
  let oldMax = scaleMax;
  chooseScale();
  let ratio = scaleMax / oldMax;
  if (isFinite(ratio) && ratio > 0) {
    for (let g = 0; g < shown.length; g++) shown[g] *= ratio;
    shownOverall *= ratio;
  }
}

// bottone attivo (colori invertiti) e spiegazione accanto ai bottoni
function applyMetricUI() {
  if (metric == 'usd') { usdButton.addClass('active'); timesButton.removeClass('active'); }
  else { timesButton.addClass('active'); usdButton.removeClass('active'); }
  modeDesc.html(metricDescriptions[metric]);
}

// reddito del gruppo g (0 = 1%, 1 = 9%, ...) nell'anno scelto
function getValue(g) {
  return rows[years[yearIndex]][groups[g].key];
}

// true se tutti e 4 i gruppi hanno un numero maggiore di 0
function hasData() {
  for (let g = 0; g < groups.length; g++) {
    if (!(getValue(g) > 0)) return false;
  }
  return true;
}

// reddito medio di tutto il paese: 50% + 40% + 10% (pesi 0.5, 0.4, 0.1)
// il top 1% non si somma perché è già dentro il top 10%
function overallAverage() {
  let r = rows[years[yearIndex]];
  return 0.5 * r.avg_posttax_usd_bottom50 + 0.4 * r.avg_posttax_usd_middle40 + 0.1 * r.avg_posttax_usd_top10;
}

// reddito totale del paese nell'anno scelto, in dollari:
// reddito medio di tutto il paese (overallAverage) * popolazione
function totalIncome() {
  let r = rows[years[yearIndex]];
  return overallAverage() * r.population;
}

// da dollari a posizione y sul canvas (0 = in basso, scaleMax = in alto)
function yPosition(dollars) {
  return map(constrain(dollars, 0, scaleMax), 0, scaleMax, height - marginBottom, marginTop);
}

// numero con il punto delle migliaia: 1419388 diventa "1.419.388"
// nfc() di p5 mette le virgole (1,419,388), poi le cambiamo in punti
function formatFull(n) {
  return nfc(round(n)).replace(/,/g, '.');
}

// numeri dell'asse in forma corta: 200000 diventa "200K", 1500000 diventa "1.5M"
// nf(numero, cifre prima della virgola, cifre dopo) al posto di toFixed, poi float() toglie gli zeri in fondo ("1.50" diventa 1.5)
function formatTick(v) {
  if (v == 0) return '0';
  if (metric == 'times') return float(nf(v, 0, 1)) + 'x';
  if (v >= 1000000) return float(nf(v / 1000000, 0, 2)) + 'M';
  return float(nf(v / 1000, 0, 1)) + 'K';
}

// colore del gruppo g, preso dalla palette del continente
function groupColor(g) {
  let shades = palette[continentName];
  if (shades == undefined) return '#999999'; // continente sconosciuto: grigio
  return shades[g];
}

// colore del testo leggibile sopra uno sfondo: scuro se lo sfondo è chiaro, chiaro se è scuro
// color() trasforma '#RRGGBB' in un colore p5, e red() / green() / blue() ne leggono i tre canali (al posto di parseInt + slice)
function readableText(hex) {
  let c = color(hex);
  let luma = 0.299 * red(c) + 0.587 * green(c) + 0.114 * blue(c); // quanto è luminoso
  if (luma > 150) return '#272318';
  return '#FFFCF2';
}

// 4. DISEGNO

function draw() {
  if (years.length == 0 || width == 0) return; // dati o canvas non pronti

  background('#FFFCF2');
  textFont('Geist Mono');
  textWeight(400); // peso normale all'inizio di ogni fotogramma

  animateValues();
  updateSubtitle();
  calcLayout();

  drawGrid();
  drawOverallLine();
  placeSubtitle();
  drawAxes();
  drawBars();

}

// le barre scivolano verso i valori veri: ogni fotogramma fanno il 16% della strada
function animateValues() {
  for (let g = 0; g < groups.length; g++) {
    let target = 0;
    if (hasData()) target = metricValue(rows[years[yearIndex]], groups[g].key);
    shown[g] = lerp(shown[g], target, 0.16);
  }
  if (hasData()) shownOverall = lerp(shownOverall, overallValue(), 0.16);
}

// calcola dove stanno le linee in base alla larghezza del canvas
// (il grafico è ruotato di 90 gradi in senso antiorario: le linee sono verticali e crescono verso l'alto)
function calcLayout() {
  // padTop e padBottom ora sono frazioni della larghezza: spazio a sinistra della prima linea e a destra dell'ultima
  let padStartPx = padTop * width;
  let padEndPx = padBottom * width;

  let areaLeft = marginLeft;
  let areaRight = width - marginRight;
  let n = groups.length;

  let fullCol = (areaRight - areaLeft) / n;

  colW = fullCol * barShare;
  colGap = fullCol * rowSpread;

  lineH = max(4, colW * lineShare);
  dotD = colW * dotShare;

  let blockW = colGap * (n - 1) + colW; // larghezza di tutte e 4 le linee insieme
  startX = areaLeft + ((areaRight - areaLeft) - blockW) / 2;

  gridLeft = startX - padStartPx;
  gridRight = startX + blockW + padEndPx;
}

// linee orizzontali sottili e numeri a sinistra
function drawGrid() {
  stroke('#CFCBB8');
  strokeWeight(1);
  for (let v = 0; v <= scaleMax; v += tickStep) {
    line(gridLeft, yPosition(v), gridRight, yPosition(v));
  }

  noStroke();
  fill('#272318');
  textSize(12);
  textAlign(RIGHT, CENTER);
  for (let v = 0; v <= scaleMax; v += tickStep) {
    text(formatTick(v), gridLeft - 14, yPosition(v));
  }
}

// linea orizzontale spessa: reddito medio di tutto il paese
// è disegnata prima delle linee dei gruppi, così le linee le passano sopra
function drawOverallLine() {
  if (hasData() == false) return;
  stroke(39, 35, 24, overallAlpha); // stesso colore di #272318, con trasparenza
  strokeWeight(overallWeight);
  line(gridLeft, yPosition(shownOverall), gridRight, yPosition(shownOverall));
}

// le 4 linee con scritta sotto e valore
function drawBars() {
  let y0 = yPosition(0); // la base: valore 0

  for (let g = 0; g < groups.length; g++) {
    let cx = startX + colGap * g + colW / 2;        // x della linea
    let h = max(0, y0 - yPosition(shown[g]));       // altezza della linea
    let cy = y0 - h;                                // centro del cerchio = fine della linea

    // scritta sotto la base (1%, 9%...)
    noStroke();
    fill('#272318');
    textSize(14);
    textAlign(CENTER, TOP);
    text(groups[g].label, cx, y0 + 16);

    // la linea si disegna solo se è più alta di 1 pixel
    if (h > 1) {
      // prima l'ombra (linea e cerchio scuri, spostati)...
      stroke('#272318');
      strokeWeight(3);
      strokeCap(SQUARE); // estremità piatte: la linea parte esattamente dalla base
      line(cx + shadowX, y0, cx + shadowX, cy + shadowY); // parte da y0 (non da y0 + shadowY) per non uscire sotto la base
      noStroke();
      fill('#272318');
      circle(cx + 2, cy + 2, dotD + 1);

      // ...poi il bordo scuro della linea (più spessa)...
      stroke('#272318');
      strokeWeight(lineH + 4);
      line(cx, y0, cx, cy);

      // ...il colore dentro (più sottile, lascia visibile il bordo)...
      stroke(groupColor(g));
      strokeWeight(lineH);
      line(cx, y0, cx, cy);
      strokeCap(ROUND); // rimette il valore di default di p5

      // ...e il cerchio in cima
      stroke('#272318');
      strokeWeight(2);
      fill(groupColor(g));
      circle(cx, cy, dotD);
    }

    if (hasData()) drawBarValue(g, cx, cy);
  }
}

// scrive il reddito del gruppo (numero in grassetto + " USD")
// sopra il cerchio se c'è spazio, altrimenti a sinistra della linea, sotto il cerchio
function drawBarValue(g, cx, cy) {
  let number = (metric == 'times') ? formatTimes(shown[g]) : formatFull(shown[g]);
  let suffix = (metric == 'times') ? '' : ' USD';

  noStroke();
  textSize(13);
  textAlign(LEFT, CENTER);

  // misura quanto sono larghe le due parti di testo
  textWeight(700);
  let numberW = textWidth(number);
  textWeight(400);
  let usdW = textWidth(suffix);
  let totalW = numberW + usdW;

  // sceglie dove scrivere
  let startTextX, textY;
  fill('#272318');
  if (cy - dotD / 2 - 14 - 7 > 0) {
    startTextX = cx - totalW / 2;                  // sopra il cerchio, centrato sulla linea
    textY = cy - dotD / 2 - 14;
  } else {
    startTextX = cx - lineH / 2 - 14 - totalW;     // a sinistra della linea, sotto il cerchio
    textY = cy + dotD / 2 + 14;
  }

  textWeight(700);
  text(number, startTextX, textY);
  textWeight(400);
  text(suffix, startTextX + numberW, textY);
}

// asse orizzontale in basso (valore 0) e asse verticale a sinistra
function drawAxes() {
  let y0 = yPosition(0);
  stroke('#272318');
  strokeWeight(3);
  line(gridLeft, y0, gridRight, y0);
  line(gridLeft, marginTop, gridLeft, y0);
}

// TESTO "AVERAGE INCOME OVERALL" (html, sopra la linea spessa)
// le misure del testo (larghezza, altezza, centrato...) stanno in style.css, nella classe .detail-sub

// misura dove si trova il testo a riposo
function setupSubtitle() {
  // getBoundingClientRect: p5 non ha un equivalente (misura la posizione sulla pagina)
  let sub = subtitleBox.elt.getBoundingClientRect();
  let chart = scrollBox.elt.getBoundingClientRect();
  subtitleLeft = sub.left + window.scrollX;
  subtitleGap = chart.top - sub.top;
  chartLeft = chart.left + window.scrollX;
}

// sposta il testo in modo che stia a destra della linea spessa, centrato sulla sua altezza
function placeSubtitle() {
  // size() senza numeri restituisce larghezza e altezza attuali dell'elemento
  let box = subtitleBox.size();

  // x: il testo inizia 10px dopo la fine della linea (ma resta dentro il canvas, a 10px dal bordo destro)
  let leftEdge = gridRight + 10 + 10;   // l'ultimo numero è lo spostamento a destra, in pixel
  subtitleBox.style('left', round(chartLeft + leftEdge - subtitleLeft) + 'px'); // style(nome, valore) al posto di .style.left = valore
  subtitleBox.style('text-align', 'left'); // il testo si appoggia alla linea

  // y: il centro del testo sta all'altezza della linea (ma dentro il canvas)
  // scrollHeight (altezza anche con il testo andato a capo): p5 non ha un equivalente
  let textH = subtitleBox.elt.scrollHeight;
  let topEdge = constrain(yPosition(shownOverall) - textH / 2, 0, height - textH);
  subtitleBox.style('top', round(subtitleGap + topEdge) + 'px');
}

// scrive il testo (solo se è cambiato)
function updateSubtitle() {
  let message = 'No data for this year';
  if (hasData()) {
    if (metric == 'times') message = 'Average income overall: <b>' + formatTimes(shownOverall) + '</b> the bottom 50%';
    else message = 'Average income overall: <b>' + formatFull(shownOverall) + '</b> USD';
  }
  if (message != lastSubtitle) {
    subtitleBox.html(message); // .html(testo) al posto di .innerHTML = testo
    lastSubtitle = message;
  }
}

// 5. BARRA DEGLI ANNI E TASTIERA

// gli elementi p5 che drawYearBar ha creato l'ultima volta (si tolgono prima di ridisegnare)
let yearItems = [];
let yearBarBusy = false; // true mentre la barra si sta ridisegnando

// mette l'elemento dentro "parentElement" e se lo ricorda, così al prossimo disegno si può togliere
function placeInYearBar(element, parentElement) {
  element.parent(parentElement); // .parent(elemento) al posto di appendChild
  yearItems.push(element);
  return element;
}

// disegna 7 posti: 3 anni prima, quello scelto al centro, 3 anni dopo
// createButton / createDiv / createSpan, .addClass e .mouseClicked al posto dell'html scritto a mano con gli onclick
// (.mouseClicked scatta al click, come l'onclick di prima: serve per il numero dell'anno, che apre una casella con il focus)
function drawYearBar() {
  // togliere la casella dell'anno può far scattare il suo onblur, che richiama questa funzione: la seconda chiamata si ferma qui
  if (yearBarBusy) return;
  yearBarBusy = true;

  for (let item of yearItems) item.remove(); // remove() toglie l'elemento dalla pagina e dalla memoria di p5
  yearItems = [];

  for (let offset = -3; offset <= 3; offset++) {
    let pos = yearIndex + offset;

    if (pos < 0 || pos >= years.length) {
      // non esiste un anno qui: posto vuoto
      placeInYearBar(createSpan('').addClass('year-button empty'), yearBar);
    } else if (offset != 0) {
      // anno normale: un bottone
      let button = placeInYearBar(createButton(str(years[pos])).addClass('year-button'), yearBar);
      button.mouseClicked(function () { changeYear(pos); });
    } else {
      // anno scelto: numero grande con le due frecce (spente al primo e all'ultimo anno)
      let arrowLeft = '<img src="illustration/arrow.svg" alt="">';
      let arrowRight = '<img src="illustration/arrow.svg" alt="">';

      let current = placeInYearBar(createDiv('').addClass('current-year'), yearBar);

      let left = placeInYearBar(createButton('').addClass('year-arrow').html(arrowLeft), current);
      if (pos == 0) left.attribute('disabled', ''); // attribute(nome, valore) al posto di setAttribute
      left.mouseClicked(function () { changeYear(pos - 1); });

      let number = placeInYearBar(createDiv(str(years[pos])).addClass('year-number'), current);
      number.attribute('title', 'Click to type a year');
      number.mouseClicked(editYear);

      let right = placeInYearBar(createButton('').addClass('year-arrow').html(arrowRight), current);
      if (pos == years.length - 1) right.attribute('disabled', '');
      right.mouseClicked(function () { changeYear(pos + 1); });
    }
  }

  yearBarBusy = false;
}

// cambia anno (chiamata dai bottoni e dalle frecce della tastiera)
function changeYear(newIndex) {
  if (newIndex < 0 || newIndex >= years.length) return; // anno che non esiste: niente
  yearIndex = newIndex;
  updateSubtitle();
  updatePanel();
  drawYearBar();
  // aggiorna l'indirizzo nel browser senza ricaricare la pagina (history.replaceState: p5 non ha un equivalente)
  history.replaceState(null, '', '?c=' + iso + '&y=' + years[yearIndex]);
}

// click sul numero dell'anno: diventa una casella dove scrivere un anno (Invio per andarci, Esc o click fuori per annullare)
// Invio ed Esc li ascolta la casella stessa (non dipendono dalla versione di p5), il click fuori lo gestisce mousePressed (qui sotto)
function editYear() {
  if (select('#yearInput') != null) return; // la casella è già aperta
  let number = select('.year-number');
  number.html(''); // toglie il numero

  // createInput() al posto dell'html scritto a mano: .id, .addClass e .attribute mettono le stesse cose di prima
  let box = placeInYearBar(createInput(''), number);
  box.id('yearInput');
  box.addClass('year-input');
  box.attribute('maxlength', '4');
  box.attribute('inputmode', 'numeric');
  box.attribute('placeholder', str(years[yearIndex]));

  // si possono scrivere solo cifre
  box.elt.addEventListener('input', function () {
    box.elt.value = box.elt.value.replace(/\D/g, '');
  });
  // Invio: vai all'anno; Esc: annulla
  box.elt.addEventListener('keydown', function (e) {
    if (e.key == 'Enter') { e.preventDefault(); submitYear(); }
    if (e.key == 'Escape') { e.preventDefault(); drawYearBar(); }
  });
  box.elt.focus(); // p5 non ha focus(): serve l'elemento html vero
}

// Invio dentro la casella dell'anno: va a quell'anno, se esiste
function submitYear() {
  let box = select('#yearInput');
  if (box == null) return;
  let typed = box.elt.value.trim();
  let found = isYearText(typed) ? years.indexOf(Number(typed)) : -1; // -1 se l'anno non c'è (per esempio 1999)
  if (found >= 0) changeYear(found);
  else drawYearBar(); // anno non valido: torna al numero
}

// click fuori dalla casella dell'anno: la casella si chiude (event.target è l'elemento su cui hai cliccato)
// i bottoni della barra anni li lasciamo stare: il loro click ridisegna già la barra (se la togliessimo adesso il click andrebbe perso)
function mousePressed(event) {
  if (select('#yearInput') == null) return;
  if (event.target.id == 'yearInput' || event.target.closest('.year-button, .year-arrow')) return;
  drawYearBar();
}

// true se il testo è un anno di 4 cifre, per esempio "2015"
function isYearText(text) {
  return /^\d{4}$/.test(text);
}

// tastiera
function keyPressed() {
  // casella dell'anno aperta: Invio per andarci, Esc per annullare
  if (select('#yearInput') != null) return; // Invio ed Esc li gestisce la casella (vedi editYear)

  // stai scrivendo nella ricerca: Invio apre il paese, Esc chiude la casella
  // (document.activeElement è l'elemento html "vero" con il focus, p5 non ha un equivalente)
  if (document.activeElement == searchInput.elt) {
    if (key == 'Enter') openSearchedCountry();
    if (key == 'Escape') closeSearch();
    return;
  }

  // frecce: cambiano anno
  if (key == 'ArrowLeft') changeYear(yearIndex - 1);
  if (key == 'ArrowRight') changeYear(yearIndex + 1);
}

// 5b. RICERCA

// la lente apre e chiude la casella; scrivi un paese e premi Invio (o sceglilo dai suggerimenti) per aprire subito il suo profilo
function setupSearch() {
  searchBox = select('#searchBox');
  searchInput = select('#searchInput');

  // suggerimenti: una <option> per paese dentro il <datalist id="countryList"> (la casella li mostra da sola)
  for (let i = 0; i < allCountries.length; i++) {
    createElement('option').attribute('value', allCountries[i].name).parent('countryList');
  }

  select('#searchButton').mousePressed(function () {
    if (searchBox.hasClass('open')) {
      closeSearch();
    } else {
      searchBox.addClass('open');
      fitCountryTitle(); // il nome si rimpicciolisce se la casella lo spingerebbe sopra i bottoni
      searchInput.elt.focus(); // p5 non ha focus(): serve l'elemento html vero
    }
  });

  // Invio apre il paese e Esc chiude la casella: lo fa keyPressed (più sotto)

  // quando scrivi si toglie l'avviso "non trovato"; se invece scegli un nome dalla lista (inputType non è un tasto premuto) si apre subito
  // .input(funzione) al posto di addEventListener('input', funzione): la funzione riceve l'evento
  searchInput.input(function (event) {
    searchInput.removeClass('no-match');
    let picked = (event.inputType == undefined || event.inputType == 'insertReplacementText');
    if (picked) openSearchedCountry();
  });
}

// nome del paese: se e' cosi' lungo che, con la casella di ricerca aperta, spingerebbe METHODOLOGY e TEAM fuori dalla pagina,
// si rimpicciolisce (e torna normale quando la casella si chiude o il nome ci sta). I nomi corti non cambiano mai.
function fitCountryTitle() {
  if (countryTitle == null || searchInput == null) return;
  let h1 = countryTitle.elt;
  let header = select('header').elt;
  let row = select('.title-row').elt;
  let toolbar = select('.toolbar').elt;
  let searchOpen = searchBox.hasClass('open');
  let openInputWidth = 220; // larghezza della casella aperta (vedi #searchBox.open #searchInput in style.css)

  let cs = getComputedStyle(h1);
  let baseSize = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--h1-size')) || 35;
  let pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderRightWidth);
  // larghezza del solo testo alla grandezza normale (la larghezza e' proporzionale alla grandezza, anche a meta' animazione)
  let textAtBase = (h1.offsetWidth - pad) / parseFloat(cs.fontSize) * baseSize;

  // larghezza dei bottoni a destra: quella che avranno a casella aperta (o chiusa)
  let toolbarWidth = toolbar.offsetWidth - searchInput.elt.offsetWidth + (searchOpen ? openInputWidth : 0);
  let rest = row.offsetWidth - h1.offsetWidth;   // freccia e margini accanto al nome
  let room = header.clientWidth - toolbarWidth - rest - pad - 12; // 12 = un po' di aria

  if (textAtBase <= room) h1.style.fontSize = '';   // ci sta: grandezza normale
  else h1.style.fontSize = max(14, baseSize * room / textAtBase) + 'px';
}

function closeSearch() {
  searchInput.value('');
  searchInput.removeClass('no-match');
  searchBox.removeClass('open');
  fitCountryTitle(); // casella chiusa: il nome torna alla sua grandezza
}

// cerca il paese scritto: prima il nome uguale, poi uno che inizia così, poi uno che lo contiene (la lista è alfabetica)
function openSearchedCountry() {
  let text = searchInput.value().trim().toLowerCase(); // trim() di p5 non esiste in p5 v2, e toLowerCase non ha equivalenti
  if (text == '') return;

  let found = null;
  let tests = [
    function (name) { return name == text; },
    function (name) { return name.startsWith(text); },
    function (name) { return name.includes(text); }
  ];
  for (let t = 0; t < tests.length && found == null; t++) {
    for (let i = 0; i < allCountries.length; i++) {
      if (tests[t](allCountries[i].name.toLowerCase())) { found = allCountries[i]; break; }
    }
  }

  if (found == null) {
    searchInput.addClass('no-match'); // testo barrato, vedi style.css
    return;
  }

  // se il paese scelto non ha l'anno corrente, country.html usa il suo ultimo anno
  let year = years.length > 0 ? years[yearIndex] : '';
  location.href = 'country.html?c=' + found.iso + '&y=' + year;
}

// 6. RIQUADRO TOTAL INCOME E TORTA

// quote di reddito totale dei 4 gruppi nell'anno scelto, nell'ordine della torta:
// bottom 50%, middle 40%, top 9%, top 1%  (null se manca qualche dato)
function pieShares() {
  let r = rows[years[yearIndex]];

  // il top 10% contiene il top 1%: la quota del 9% è la differenza
  let top9 = r.share_posttax_top10 - r.share_posttax_top1;

  let shares = [r.share_posttax_bottom50, r.share_posttax_middle40, top9, r.share_posttax_top1];

  for (let i = 0; i < shares.length; i++) {
    if (!(shares[i] >= 0)) return null; // non è un numero valido
  }
  return shares;
}

// prepara il riquadro marrone (titolo, bottone info, didascalia, torta e legenda stanno in country.html)
// lo stile di ogni pezzo sta in style.css, nelle classi .gdp-...
function setupPanel() {
  // i pallini della legenda prendono il colore del continente
  for (let i = 0; i < legendDots.length; i++) {
    legendDots[i].style('background', groupColor(i)); // style(nome, valore) al posto di .style.background = valore
  }

  placePanel();
  updatePanel();
  panel.addClass('ready'); // nel css parte nascosto (display: none): con la classe 'ready' si mostra

  // la torta è un secondo sketch p5 (modalità istanza): ha il suo canvas, separato dall'istogramma
  new p5(pieSketch, pieBox.elt);
}

// bottone "i" del riquadro (collegata al bottone con mouseClicked in setup): apre o chiude il riquadro con le informazioni
function toggleGdpInfo() {
  // il riquadro parte subito sotto l'intestazione (titolo e bottone restano visibili)
  // position() senza numeri restituisce { x, y } dell'elemento dentro il riquadro (al posto di offsetTop), height è la sua altezza
  // si riseleziona: width e height di p5 sono la misura del momento della select(), e in setup il riquadro era ancora nascosto
  panelHead = select('#gdpHead');
  panelInfo.style('top', (panelHead.position().y + panelHead.height) + 'px');

  let isOpen = (panelInfo.hasClass('open') == false);
  if (isOpen) panelInfo.addClass('open');
  else panelInfo.removeClass('open');

  // la "i" diventa "x" finché il riquadro è aperto
  if (isOpen) {
    panelInfoButton.html('x');
    panelInfoButton.attribute('aria-label', 'Close'); // attribute(nome, valore) al posto di setAttribute
  } else {
    panelInfoButton.html('i');
    panelInfoButton.attribute('aria-label', 'Info');
  }
}

// posiziona il riquadro a destra: va dal fondo dell'header alla linea degli anni, a distanza panelGap da tutte e due
function placePanel() {
  // getBoundingClientRect: p5 non ha un equivalente (window.scrollX / scrollY neppure)
  let headerBottom = select('header').elt.getBoundingClientRect().bottom + window.scrollY;
  let yearLine = yearBar.elt.getBoundingClientRect().top + window.scrollY;

  let top = headerBottom + panelGap;
  let panelH = yearLine - panelGap - top;

  panel.style('width', round(windowWidth * 0.291) + 'px');
  panel.style('height', max(panelH, 300) + 'px'); // mai più basso di 300px, anche con la finestra molto bassa
  panelHeightNow = max(panelH, 300);
  panelWidthNow = round(windowWidth * 0.291);
  // position(x, y) al posto di style.left / style.top
  panel.position(round(windowWidth * 0.645 + window.scrollX), round(top));
  fitLegend();
}

// aspetto del riquadro come nel modello: margini laterali e sotto, torta, didascalia e legenda (frasi su due righe)
// le misure verticali sono frazioni dell'altezza del riquadro (0.03 = 3%), poi tenute tra un minimo e un massimo in pixel:
// così con la finestra bassa tutto si stringe insieme, ma il testo non diventa illeggibile
let pieMarginTop = 0.035;     // spazio sopra la torta
let pieMarginBottom = 0.035;  // spazio sotto la torta
let pieWidthShare = 0.75;     // la torta e' larga questa parte della larghezza interna del riquadro (1 = fino ai margini del testo)
let legendBottomPad = 0.08;   // spazio sotto la legenda (nel css era 24)
let legendSidePad = 0.1;      // padding laterale del riquadro, frazione della larghezza (minimo 20px, massimo 41px; nel css era 26)
let legendIndent = 0.03;      // la legenda e' rientrata rispetto al titolo, frazione della larghezza (minimo 6px, massimo 13px)
let legendFontSize = 0.026;   // grandezza del testo della legenda (minimo 11px, massimo 16px)
let legendDotSize = 0.034;    // diametro dei pallini (minimo 14px, massimo 22px)
let legendOneLineChars = 52;  // caratteri della frase piu' lunga: con il testo cosi' piccolo da farcela, la frase sta su una riga sola
let legendMinFont = 8;        // grandezza minima del testo della legenda
let legendTextWidth = 30;     // larghezza massima del testo in caratteri: oltre va a capo (di solito su due righe)
let legendItemGap = 0.014;    // spazio tra una voce e l'altra (minimo 5px, massimo 12px)
let legendDotGap = 0.022;     // spazio tra pallino e frase (minimo 8px, massimo 14px)

// frazione dell'altezza del riquadro -> pixel, tra un minimo e un massimo
let panelAboveRoom = 100;  // spazio fisso sopra la torta (padding, titolo, spiegazione, didascalia), stima in px
let panelWidthNow = 400;  // larghezza del riquadro, la scrive placePanel
let sidePadNow = 41;      // padding laterale attuale (lo scrive fitLegend, lo legge pieSize)
let panelHeightNow = 600; // altezza del riquadro, la scrive placePanel (a quel punto il riquadro e' ancora nascosto, clientHeight darebbe 0)
function panelRel(fraction, minPx, maxPx) {
  return round(constrain(fraction * panelHeightNow, minPx, maxPx));
}

function fitLegend() {
  sidePadNow = round(constrain(legendSidePad * panelWidthNow, 20, 41));
  let indent = round(constrain(legendIndent * panelWidthNow, 6, 13));
  panel.style('padding-left', sidePadNow + 'px');
  panel.style('padding-right', sidePadNow + 'px');
  panel.style('padding-bottom', panelRel(legendBottomPad, 24, 54) + 'px');
  pieBox.style('flex', '1 1 0px');   // la scatola della torta prende lo spazio che avanza: didascalia e legenda restano dove sono
  let pieMT = panelRel(pieMarginTop, 6, 30);
  let pieMB = panelRel(pieMarginBottom, 6, 30);
  pieBox.style('margin', pieMT + 'px 0 ' + pieMB + 'px');

  // didascalia: testo normale, in grassetto solo il numero
  panelCaption.style('font-weight', '400');

  // legenda: rientro, distanza tra le voci, pallino e frasi su due righe con interlinea stretta
  let dot = panelRel(legendDotSize, 14, 22);
  let dotGap = panelRel(legendDotGap, 8, 14);

  // grandezza del testo: il testo e' lo stesso di sempre, e va a capo da solo nello spazio che c'e'
  // - "twoLineFont" = la grandezza piu' grande con cui la frase sta su due righe (un carattere del font mono e' largo circa 0.6 volte la sua altezza)
  // - "oneLineFont" = la grandezza con cui la frase sta su una riga sola
  // quando la torta verrebbe schiacciata, il testo si rimpicciolisce da twoLineFont verso oneLineFont:
  // piu' piccolo e', meno righe gli servono, e alla fine ne basta una. Cosi' la legenda si abbassa e la torta resta grande
  let textRoom = panelWidthNow - 2 * sidePadNow - indent - dot - dotGap - 4; // 4 = i bordi del riquadro
  let itemGap = panelRel(legendItemGap, 5, 12);
  let twoLineFont = constrain(min(legendFontSize * panelHeightNow, textRoom / (legendTextWidth * 0.6)), legendMinFont, 16);
  let oneLineFont = max(textRoom / (legendOneLineChars * 0.6), legendMinFont);

  let legendH = 4 * (2 * twoLineFont * 1.05) + 3 * itemGap; // altezza della legenda con il testo su due righe
  let pieRoom = panelHeightNow - panelAboveRoom - pieMT - pieMB - legendH - panelRel(legendBottomPad, 24, 54);
  let pieWanted = (panelWidthNow - 2 * sidePadNow) * pieWidthShare;
  let squeeze = constrain((pieWanted - pieRoom) / (pieWanted * 0.5), 0, 1); // 0 = la torta ha tutto lo spazio, 1 = e' schiacciata del tutto
  let fontSize = round(lerp(twoLineFont, min(oneLineFont, twoLineFont), squeeze) * 10) / 10;

  select('.gdp-legend').style('margin-left', indent + 'px');
  select('.gdp-legend').style('gap', itemGap + 'px');
  for (let i = 0; i < legendDots.length; i++) {
    legendDots[i].style('flex', '0 0 ' + dot + 'px');
    legendDots[i].style('width', dot + 'px');
    legendDots[i].style('height', dot + 'px');
  }
  for (let i = 0; i < legendTexts.length; i++) {
    legendTexts[i].style('font-size', fontSize + 'px');
    legendTexts[i].style('line-height', '1.05');
    legendTexts[i].style('max-width', 'none'); // va a capo solo quando finisce lo spazio, non a un numero fisso di caratteri
    legendTexts[i].style('white-space', 'normal');
  }
  selectAll('.gdp-legend-item').forEach(function (item) { item.style('gap', dotGap + 'px'); });
}

// scrive didascalia e legenda per l'anno scelto
function updatePanel() {
  let r = rows[years[yearIndex]];

  // "2018 total income = 20.656.515 million USD" (reddito medio * popolazione)
  let totalText = 'n/a';
  let total = totalIncome();
  if (total > 0) {
    totalText = '<b>' + formatFull(total / 1000000) + ' million</b> USD';
  }
  panelCaption.html(years[yearIndex] + ' total income = ' + totalText);

  // "The top 1% earned 15,3% of the country's total income."
  let shares = pieShares();
  for (let i = 0; i < legendGroups.length; i++) {
    if (shares == null) {
      legendTexts[i].html('The ' + legendGroups[i].name + ': no data for this year.');
    } else {
      let share = shares[legendGroups[i].shareIndex];
      // nf(numero, cifre prima della virgola, cifre dopo): 15.3 resta "15.3", poi il punto diventa virgola
      let percent = nf(share * 100, 0, 1).replace('.', ',');
      legendTexts[i].html('The ' + legendGroups[i].name + ' earned ' + percent + '% of the country\u2019s total income.');
    }
  }
}

// lato del canvas della torta: larghezza interna del riquadro, ma mai più alto dello spazio
// che resta tra didascalia e legenda (la scatola pieBox lo prende da sola, vedi .gdp-pie in style.css), tra 90 e 420 pixel
function pieSize() {
  let wanted = (panel.elt.clientWidth - 2 * sidePadNow) * pieWidthShare; // larghezza interna = stessi margini laterali del testo
  let room = pieBox.elt.clientHeight; // clientHeight: p5 non ha un equivalente
  return round(constrain(min(wanted, room), 90, 460));
}

// lo sketch della torta
// "p" è l'oggetto p5 di questo sketch: ogni funzione di p5 si scrive con "p." davanti
function pieSketch(p) {
  p.setup = function () {
    p.createCanvas(pieSize(), pieSize());
  };

  p.draw = function () {
    p.clear(); // sfondo trasparente

    // se il riquadro cambia larghezza, la torta si adatta
    if (pieSize() != p.width) p.resizeCanvas(pieSize(), pieSize());

    let shares = pieShares();
    if (shares == null) return; // niente dati: niente torta

    let diameter = p.width - 4;
    let angle = -p.HALF_PI; // si parte da ore 12

    p.stroke('#272318');
    p.strokeWeight(2);

    // colore di ogni spicchio, nello stesso ordine di pieShares:
    // bottom 50% = colore 3, middle 40% = 2, top 9% = 1, top 1% = 0
    let colorOf = [3, 2, 1, 0];

    for (let i = 0; i < shares.length; i++) {
      let sweep = shares[i] * p.TWO_PI; // l'angolo dello spicchio: la sua quota di giro intero
      if (sweep > 0.002) { // salta gli spicchi nulli
        p.fill(groupColor(colorOf[i]));
        p.arc(p.width / 2, p.height / 2, diameter, diameter, angle, angle + sweep, p.PIE);
      }
      angle += sweep; // il prossimo spicchio parte dove finisce questo
    }
  };
}