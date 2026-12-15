// VARIABILI UNIVERSALI 

let csvPath = 'assets/wid_panel_2000_2024.csv';

// colori dei gruppi, nell'ordine 1%, 9%, 40%, 50% (dal piu' chiaro al piu' scuro)
let barColors = {
  times: ['#9DABEB', '#7988CF', '#5767B3', '#354690'], // multiplier
  usd:   ['#FFAAB4', '#F17B89', '#E05263', '#C33344']  // average income (USD)
};
let pieColors = ['#E0B8FA', '#D6A0F9', '#B358EB', '#7923AF']; // torta: viola, a meta' strada tra il blu e il rosso (stesso salto di chiaro/scuro)
// colonna "average overall": la versione più chiara del colore della metrica (più chiara anche dell'1%)
let overallColors = {
  times: '#CDD5F7', // blu chiaro (multiplier)
  usd:   '#FFD4D9'  // rosso chiaro (average income, USD)
};
let overallLabel = 'AVERAGE\nOVERALL'; // scritta sotto la colonna dell'income medio (\n = vai a capo)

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
let marginRight = 40;    // spazio a destra dell'ultima colonna
let marginTop = 50;      // sopra: ci sta il valore della linea più alta
let marginBottom = 84;   // sotto: le scritte delle colonne (AVERAGE OVERALL va su due righe) + aria prima della linea degli anni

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
let overallWeight = 2; // spessore della linea orizzontale dell'income medio
let overallAlpha = 100; // trasparenza di quella linea, da 0 (invisibile) a 255 (piena)
// (versione precedente) let panelHeightShare = 0.88;  // altezza del riquadro della torta rispetto allo spazio disponibile (1 = tutto lo spazio; piu' basso = piu' schiacciato)
// (versione precedente) let panelRightShare = 0.95;   // dove finisce
// (versione precedente) let panelGap = 36;  // spazio tra il riquadro TOTAL INCOME e le due linee (sopra: l'header, sotto: la linea degli anni)
let panelLeftShare = 0.63;    // dove inizia il riquadro, frazione della larghezza della finestra (piu' basso = piu' largo)
let panelBaseW = 540;         // larghezza e altezza di riferimento del modello: se la colonna e' piu' piccola,
let panelBaseH = 784;         // testi, spazi e torta si rimpiccioliscono tutti insieme

// METRICA, come nell'index: 'usd' = reddito medio in dollari, 'times' = quante volte il 50% piu' povero (che vale sempre 1x)
// la scelta viene dall'index (sessionStorage) e si puo' cambiare con i due bottoni sotto il titolo
let metric = 'usd';
let metricDescriptions = {
  times: 'HOW MANY TIMES MORE EACH GROUP EARNS THAN THE BOTTOM 50% (ALWAYS 1X).',
  usd: 'AVERAGE POST-TAX INCOME OF EACH GROUP, IN USD.'
};
let usdButton, timesButton, modeDesc;

// dati del paese
let iso; // codice del paese (per esempio "IT")
let allCountries = []; // tutti i paesi del csv { name, iso }, per la ricerca
let years = []; // anni disponibili, in ordine
let rows = {}; // rows[anno] = tutti i valori di quell'anno
let countryName = '';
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
let searchError; // avviso sotto la ricerca quando il testo non e' un paese
let subtitleBox;       // l'avviso "No data for this year" (vuoto negli anni con dati)
let lastSubtitle = ''; // ultimo testo scritto (per riscrivere solo se cambia)

// riquadro TOTAL INCOME (la struttura sta in country.html, qui lo troviamo e lo riempiamo)
let panel, panelCaption, pieBox;
let legendDots = [];   // i 4 pallini colorati della legenda
let legendTexts = [];  // le 4 frasi della legenda
let panelReady = false; // diventa true quando il riquadro è pronto (serve a windowResized)
let panelTotal;         // la riga "2018 total income = ..." sotto la torta
let pieTip;             // il tooltip della torta (lo stile e' quello di #tooltip in style.css)
let pieOver = false;    // true quando il mouse sta sopra la torta
let pieShadow = 5;      // ombra della torta (come quella delle barre)
let shownShares = [0, 0, 0, 0]; // quote animate della torta, nell'ordine di pieShares (bottom 50%, middle 40%, top 9%, top 1%)
let shownTotal = 0;             // reddito totale animato, in milioni di dollari
let lastTotalText = '';         // ultimi testi scritti nel riquadro (si riscrive solo se cambiano)
let lastLegendTexts = ['', '', '', ''];
let lastTipKey = '';            // ultimo contenuto scritto nel tooltip

// SETUP E LETTURA DEI DATI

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
  panelCaption = select('#gdpCaption');
  pieBox = select('#gdpPie');
  panelTotal = select('#gdpTotal');
  legendDots = selectAll('.gdp-dot');
  legendTexts = selectAll('.gdp-legend-text');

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

// FUNZIONI DI AIUTO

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
  // classe sul <body> con la metrica scelta: l'avviso della ricerca prende il suo colore (vedi .search-error in style.css)
  select('body').removeClass('metric-usd');
  select('body').removeClass('metric-times');
  select('body').addClass('metric-' + metric);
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

// colore del gruppo g (0 = 1%, 3 = 50%) per linee e pallini: blu per il multiplier, rosso per l'average income (USD)
function groupColor(g) {
  return barColors[metric][g];
}

// colore del gruppo g per la torta e la sua legenda
function pieColor(g) {
  return pieColors[g];
}

// DISEGNO

function draw() {
  if (years.length == 0 || width == 0) return; // dati o canvas non pronti

  background('#FFFCF2');
  textFont('Geist Mono');
  textWeight(400); // peso normale all'inizio di ogni fotogramma

  animateValues();
  if (panelReady) animatePanel(); // anche i numeri e la torta di income share scivolano verso i valori veri
  updateSubtitle();
  calcLayout();

  drawGrid();
  drawOverallLine();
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
  let overallTarget = hasData() ? overallValue() : 0;
  shownOverall = lerp(shownOverall, overallTarget, 0.16);
}

// calcola dove stanno le linee in base alla larghezza del canvas
// (il grafico è ruotato di 90 gradi in senso antiorario: le linee sono verticali e crescono verso l'alto)
function calcLayout() {
  // padTop e padBottom ora sono frazioni della larghezza: spazio a sinistra della prima linea e a destra dell'ultima
  let padStartPx = padTop * width;
  let padEndPx = padBottom * width;

  let areaLeft = marginLeft;
  let areaRight = width - marginRight;
  let n = groups.length + 1; // i 4 gruppi + la colonna "average overall"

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
  textSize(16);
  textAlign(RIGHT, CENTER);
  for (let v = 0; v <= scaleMax; v += tickStep) {
    text(formatTick(v), gridLeft - 14, yPosition(v));
  }
}

// linea orizzontale sottile: reddito medio di tutto il paese, alla stessa altezza del cerchio della colonna "average overall"
// è disegnata prima delle colonne, così le colonne le passano sopra
function drawOverallLine() {
  if (hasData() == false) return;
  stroke(39, 35, 24, overallAlpha); // stesso colore di #272318, con trasparenza
  strokeWeight(overallWeight);
  line(gridLeft, yPosition(shownOverall), gridRight, yPosition(shownOverall));
}

// le 5 colonne: i 4 gruppi (1%, 9%, 40%, 50%) e, in fondo, "average overall" (reddito medio di tutto il paese)
function drawBars() {
  for (let g = 0; g < groups.length; g++) {
    let cx = startX + colGap * g + colW / 2; // x della linea
    drawColumn(cx, shown[g], groupColor(g), groups[g].label);
  }
  let cx = startX + colGap * groups.length + colW / 2; // la quinta colonna, dopo il 50%
  drawColumn(cx, shownOverall, overallColors[metric], overallLabel);
}

// una colonna: scritta sotto la base, linea con ombra, cerchio in cima e valore
function drawColumn(cx, value, col, label) {
  let y0 = yPosition(0);                     // la base: valore 0
  let h = max(0, y0 - yPosition(value));     // altezza della linea
  let cy = y0 - h;                           // centro del cerchio = fine della linea

  // scritta sotto la base (1%, 9%..., AVERAGE OVERALL su due righe)
  noStroke();
  fill('#272318');
  textSize(18);
  textLeading(21);
  textAlign(CENTER, TOP);
  text(label, cx, y0 + 16);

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
    stroke(col);
    strokeWeight(lineH);
    line(cx, y0, cx, cy);
    strokeCap(ROUND); // rimette il valore di default di p5

    // ...e il cerchio in cima
    stroke('#272318');
    strokeWeight(2);
    fill(col);
    circle(cx, cy, dotD);
  }

  if (hasData()) drawBarValue(value, cx, cy);
}

// scrive il valore della colonna (numero in grassetto + " USD")
// sopra il cerchio se c'è spazio, altrimenti a sinistra della linea, sotto il cerchio
function drawBarValue(value, cx, cy) {
  let number = (metric == 'times') ? formatTimes(value) : formatFull(value);
  let suffix = (metric == 'times') ? '' : ' USD';

  noStroke();
  textSize(17);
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
  if (cy - dotD / 2 - 14 - 9 > 0) {
    startTextX = cx - totalW / 2;  // sopra il cerchio, centrato sulla linea
    textY = cy - dotD / 2 - 14;
  } else {
    startTextX = cx - lineH / 2 - 14 - totalW; // a sinistra della linea, sotto il cerchio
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

// AVVISO "NO DATA" (html, sopra il grafico): negli anni con dati resta vuoto
// scrive il testo (solo se è cambiato)
function updateSubtitle() {
  let message = hasData() ? '' : 'No data for this year';
  if (message != lastSubtitle) {
    subtitleBox.html(message); // .html(testo) al posto di .innerHTML = testo
    lastSubtitle = message;
  }
}

// BARRA DEGLI ANNI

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
  // click fuori dalla ricerca: la casella si chiude (closest cerca #searchBox risalendo dall'elemento cliccato)
  if (searchBox != null && searchBox.hasClass('open') && event.target.closest('#searchBox') == null) closeSearch();

  if (select('#yearInput') == null) return;
  if (event.target.id == 'yearInput' || event.target.closest('.year-button, .year-arrow')) return;
  drawYearBar();
}

// true se il testo è un anno di 4 cifre (es.2000)
function isYearText(text) {
  return /^\d{4}$/.test(text);
}

// tastiera
function keyPressed() {
  // casella dell'anno aperta: Invio per andarci, Esc per annullare
  if (select('#yearInput') != null) return; // Invio ed Esc li gestisce la casella (vedi editYear)

  // stai scrivendo nella ricerca: frecce, Invio ed Esc li gestisce la casella (vedi setupSearchMenu)
  // (document.activeElement è l'elemento html "vero" con il focus, p5 non ha un equivalente)
  if (document.activeElement == searchInput.elt) return;

  // frecce: cambiano anno
  if (key == 'ArrowLeft') changeYear(yearIndex - 1);
  if (key == 'ArrowRight') changeYear(yearIndex + 1);
}

// BARRE RICERCA

// la lente apre la casella (e ci mette subito il cursore: si scrive senza cliccarla); con del testo scritto la lente cerca, con la casella vuota la chiude
// mentre scrivi, sotto la casella si apre la finestra con i paesi che corrispondono: click (o frecce + Invio) per aprire il profilo
function setupSearch() {
  searchBox = select('#searchBox');
  searchInput = select('#searchInput');
  setupSearchMenu();

  select('#searchButton').mousePressed(function (event) {
    event.preventDefault(); // senza questo il browser da' il focus al bottone e lo toglie alla casella appena aperta
    if (searchBox.hasClass('open') == false) {
      searchBox.addClass('open');
      fitCountryTitle(); // il nome si rimpicciolisce se la casella lo spingerebbe sopra i bottoni
      searchInput.elt.focus(); // p5 non ha focus(): serve l'elemento html vero
    } else if (searchInput.value().trim() != '') {
      submitSearch();
    } else {
      closeSearch();
    }
  });

  // .input(funzione) al posto di addEventListener('input', funzione): a ogni tasto si aggiorna la finestra dei suggerimenti
  searchInput.input(updateSearchMenu);
}

// i paesi tra cui cercare
function searchList() {
  return allCountries;
}

// apre il profilo del paese c (se non ha l'anno corrente, country.html usa il suo ultimo anno)
function goToCountry(c) {
  let year = years.length > 0 ? years[yearIndex] : '';
  // location.replace al posto di location.href: il nuovo paese prende il posto di quello attuale nella cronologia,
  // cosi' la freccia indietro torna alla pagina principale e non al paese precedente
  location.replace('country.html?c=' + c.iso + '&y=' + year);
}

// FINESTRA DEI SUGGERIMENTI (al posto del menu del browser): la crea setupSearchMenu, sta sotto la casella, stile in .search-menu (style.css)
let searchMenu;          // la finestra
let searchMatches = [];  // i paesi che corrispondono al testo scritto, nell'ordine della finestra
let searchActive = -1;   // voce scelta con le frecce su/giu' (-1 = nessuna)

// crea finestra e avviso, e collega tastiera e click (chiamata una volta, quando la lista dei paesi e' pronta)
function setupSearchMenu() {
  // avviso "non e' un paese": nasce nascosto sotto la casella, si mostra con la classe 'visible' (vedi .search-error in style.css)
  searchError = createDiv('Country not found').addClass('search-error').parent(searchBox);
  searchMenu = createDiv('').addClass('search-menu').parent(searchBox);

  // click su una voce: apre quel paese (mousedown + preventDefault: la casella non perde il focus prima del click)
  searchMenu.elt.addEventListener('mousedown', function (e) {
    let item = e.target.closest('.search-item');
    if (item == null) return;
    e.preventDefault();
    goToCountry(searchMatches[Number(item.dataset.i)]);
  });
  // mouse sopra una voce: diventa quella scelta (cosi' mouse e frecce non ne evidenziano due insieme)
  searchMenu.elt.addEventListener('mousemove', function (e) {
    let item = e.target.closest('.search-item');
    if (item != null) setSearchActive(Number(item.dataset.i), false);
  });

  // tastiera dentro la casella (la ascolta la casella stessa, non dipende dalla versione di p5)
  searchInput.elt.addEventListener('keydown', function (e) {
    if (e.key == 'ArrowDown') { e.preventDefault(); moveSearchActive(1); }
    if (e.key == 'ArrowUp')   { e.preventDefault(); moveSearchActive(-1); }
    if (e.key == 'Enter')     { e.preventDefault(); submitSearch(); }
    if (e.key == 'Escape')    { e.preventDefault(); closeSearch(); }
  });
}

// paesi il cui nome contiene il testo: prima quelli che iniziano cosi', poi gli altri, in ordine alfabetico
function findMatches(text) {
  let starts = [];
  let inside = [];
  for (let c of searchList()) {
    let name = c.name.toLowerCase();
    if (name.startsWith(text)) starts.push(c);
    else if (name.includes(text)) inside.push(c);
  }
  let byName = function (a, b) { return a.name.localeCompare(b.name); };
  return starts.sort(byName).concat(inside.sort(byName));
}

// aggiorna finestra e avviso con il testo scritto (chiamata a ogni tasto)
function updateSearchMenu() {
  let text = searchInput.value().trim().toLowerCase(); // trim() di p5 non esiste in p5 v2, e toLowerCase non ha equivalenti
  searchActive = -1;
  searchMatches = (text == '') ? [] : findMatches(text);

  let wrong = (text != '' && searchMatches.length == 0);
  if (wrong) { searchInput.addClass('no-match'); searchError.addClass('visible'); }
  else { searchInput.removeClass('no-match'); searchError.removeClass('visible'); }

  if (searchMatches.length == 0) {
    searchMenu.removeClass('visible');
    return;
  }

  // una voce per paese, con la parte scritta in grassetto
  let html = '';
  for (let i = 0; i < searchMatches.length; i++) {
    let name = searchMatches[i].name;
    let at = name.toLowerCase().indexOf(text);
    html += '<div class="search-item" data-i="' + i + '">' + name.slice(0, at) + '<b>' + name.slice(at, at + text.length) + '</b>' + name.slice(at + text.length) + '</div>';
  }
  searchMenu.html(html);
  searchMenu.elt.scrollTop = 0;
  searchMenu.addClass('visible');
}

// evidenzia la voce i (e, se serve, scorre la finestra per farla vedere)
function setSearchActive(i, scroll) {
  searchActive = i;
  if (k == i) items[k].addClass('active'); else items[k].removeClass('active');
  if (scroll && items[i]) items[i].scrollIntoView({ block: 'nearest' });
}

// frecce su/giu': passa alla voce dopo o prima (dall'ultima si torna alla prima)
function moveSearchActive(step) {
  let n = searchMatches.length;
  if (n == 0) return;
  let next = (searchActive < 0) ? (step > 0 ? 0 : n - 1) : (searchActive + step + n) % n;
  setSearchActive(next, true);
}

// Invio o lente con del testo: apre la voce scelta, altrimenti il primo paese della lista; se non c'e' nessun paese, l'avviso
function submitSearch() {
  updateSearchMenuIfStale();
  if (searchMatches.length == 0) {
    if (searchInput.value().trim() != '') { searchInput.addClass('no-match'); searchError.addClass('visible'); }
    return;
  }
  goToCountry(searchMatches[searchActive >= 0 ? searchActive : 0]);
}

// la lista dei suggerimenti va ricalcolata solo se e' vuota ma c'e' del testo (per esempio subito dopo aver aperto la casella)
function updateSearchMenuIfStale() {
  if (searchMatches.length == 0 && searchInput.value().trim() != '') {
    let keep = searchActive;
    updateSearchMenu();
    searchActive = keep;
  }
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
  let openInputWidth = 260; // larghezza della casella aperta (vedi #searchBox.open #searchInput in style.css)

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
  searchError.removeClass('visible');
  searchMenu.removeClass('visible');
  searchMatches = [];
  searchBox.removeClass('open');
  fitCountryTitle(); // casella chiusa: il nome torna alla sua grandezza
}

// RIQUADRO TOTAL INCOME E TORTA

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
  // i pallini della legenda prendono i colori della torta
  for (let i = 0; i < legendDots.length; i++) {
    legendDots[i].style('background', pieColor(i)); // style(nome, valore) al posto di .style.background = valore
  }

  // didascalia sotto il titolo (il totale sta sotto la torta, vedi updatePanel)
  panelCaption.html('Total post-tax income divided by four groups: the poorest 50%, the middle 40%, the next 9% and the richest 1%.');

  // tooltip della torta: createDiv + id 'tooltip' prende lo stile del tooltip del sito (style.css), la classe pie-tip ne cambia solo la larghezza
  pieTip = createDiv('').id('tooltip').addClass('pie-tip');
  pieBox.mouseOver(function () { pieOver = true; });
  pieBox.mouseOut(function () { pieOver = false; });

  placePanel();
  updatePanel();
  panel.addClass('ready'); // nel css parte nascosto (display: none): con la classe 'ready' si mostra

  // la torta è un secondo sketch p5 (modalità istanza): ha il suo canvas, separato dall'istogramma
  new p5(pieSketch, pieBox.elt);
}

// tocca header e linea degli anni e arriva fino al bordo della finestra
function placePanel() {
  // getBoundingClientRect: p5 non ha un equivalente (window.scrollX / scrollY neppure)
  let top = select('header').elt.getBoundingClientRect().bottom + window.scrollY;
  let yearLine = yearBar.elt.getBoundingClientRect().top + window.scrollY;
  let left = round(windowWidth * panelLeftShare);
  let w = windowWidth - left;
  let h = round(yearLine - top);

  panel.style('width', w + 'px');
  panel.style('height', h + 'px');
  // position(x, y) al posto di style.left / style.top
  panel.position(left + window.scrollX, round(top));

  // --s = scala di tutte le misure in style.css (1 = come nel modello)
  panelScale = constrain(min(w / panelBaseW, h / panelBaseH), 0.6, 1.3);
  panel.elt.style.setProperty('--s', panelScale); // p5 style() non scrive le variabili css
}

let panelScale = 1;

// scrive didascalia e legenda per l'anno scelto
function updatePanel() {
  let r = rows[years[yearIndex]];

  // "2018 total income = 20.656.515 million USD" (reddito medio * popolazione)
  // il numero e' quello animato (shownTotal, in milioni di dollari)
  let totalText = 'n/a';
  let total = totalIncome();
  if (total > 0) {
    totalText = '<b>' + formatFull(shownTotal) + ' million</b> USD';
  }
  let caption = years[yearIndex] + ' total income = ' + totalText;
  if (caption != lastTotalText) { // .html() solo se il testo e' cambiato
    panelTotal.html(caption);
    lastTotalText = caption;
  }

  // "The top 1% earned 15,3% of the country's total income."
  let shares = pieShares();
  for (let i = 0; i < legendGroups.length; i++) {
    let sentence;
    if (shares == null) {
      sentence = 'The ' + legendGroups[i].name + ': no data for this year.';
    } else {
      let share = shownShares[legendGroups[i].shareIndex]; // quota animata
      // nf(numero, cifre prima della virgola, cifre dopo): 15.3 resta "15.3", poi il punto diventa virgola
      let percent = nf(share * 100, 0, 1).replace('.', ',');
      sentence = 'The ' + legendGroups[i].name + ' earned <b>' + percent + '%</b>.';
    }
    if (sentence != lastLegendTexts[i]) {
      legendTexts[i].html(sentence);
      lastLegendTexts[i] = sentence;
    }
  }
}

// come animateValues, ma per il riquadro: quote della torta e reddito totale si avvicinano ai valori veri (16% della strada a ogni fotogramma)
function animatePanel() {
  let shares = pieShares();
  for (let i = 0; i < shownShares.length; i++) {
    let target = (shares == null) ? 0 : shares[i];
    shownShares[i] = lerp(shownShares[i], target, 0.16);
    if (abs(shownShares[i] - target) < 0.00001) shownShares[i] = target; // arrivata: si ferma esattamente sul valore vero (cosi' legenda e tooltip arrotondano uguale)
  }
  let total = totalIncome();
  let totalTarget = total > 0 ? total / 1000000 : 0;
  shownTotal = lerp(shownTotal, totalTarget, 0.16);
  if (abs(shownTotal - totalTarget) < 0.01) shownTotal = totalTarget;
  updatePanel();
}

// fetta sotto il mouse (indice nell'ordine di pieShares), -1 se il mouse non e' su nessuna fetta
function pieSliceAt(mx, my, cx, cy, radius) {
  let dx = mx - cx;
  let dy = my - cy;
  if (dx * dx + dy * dy > radius * radius) return -1; // fuori dal cerchio
  let a = (atan2(dy, dx) + HALF_PI + TWO_PI) % TWO_PI; // angolo da ore 12, in senso orario (come la torta)
  let start = 0;
  for (let i = 0; i < shownShares.length; i++) {
    let sweep = shownShares[i] * TWO_PI;
    if (sweep > 0.002 && a >= start && a < start + sweep) return i;
    start += sweep;
  }
  return -1;
}

// scrive e posiziona il tooltip (stessa struttura di quello del grafico: nome, riga con il valore in grassetto, blocco scuro in fondo)
function showPieTip(slice, x, y) {
  let shares = pieShares();
  if (shares == null) { pieTip.removeClass('visible'); return; }

  let g = 0; // il gruppo della legenda che usa questa fetta
  for (let k = 0; k < legendGroups.length; k++) {
    if (legendGroups[k].shareIndex == slice) g = k;
  }
  let percent = nf(shares[slice] * 100, 0, 1).replace('.', ',');
  let million = formatFull(shares[slice] * totalIncome() / 1000000);

  let content = '<div class="tt-name">' + legendGroups[g].name.toUpperCase() + '</div>' +
    '<div class="tt-row">Income share<b>' + percent + '%</b></div>' +
    '<div class="tt-gap">= ' + million + ' million USD</div>';
  if (content != lastTipKey) { pieTip.html(content); lastTipKey = content; }

  // vicino al mouse; se uscirebbe dalla finestra passa dall'altra parte
  let w = pieTip.elt.offsetWidth;
  let h = pieTip.elt.offsetHeight;
  let left = x + 18;
  let top = y + 18;
  if (left + w > windowWidth - 8) left = x - 18 - w;
  if (top + h > windowHeight - 8) top = y - 18 - h;
  pieTip.style('left', max(8, left) + 'px');
  pieTip.style('top', max(8, top) + 'px');
  pieTip.addClass('visible');
}

// dimensioni torta
function pieSize() {
  let wanted = 298 * panelScale + 9; // larghezza interna = stessi margini laterali del testo
  let room = pieBox.elt.clientHeight; // clientHeight: p5 non ha un equivalente
  return round(constrain(min(wanted, room), 90, 400));
}

// sketch della torta
// "p" è l'oggetto p5 di questo sketch: ogni funzione di p5 si scrive con "p." davanti
function pieSketch(p) {
  p.setup = function () {
    p.createCanvas(pieSize(), pieSize());
  };

  p.draw = function () {
    p.clear(); // sfondo trasparente

    // se il riquadro cambia larghezza, la torta si adatta
    if (pieSize() != p.width) p.resizeCanvas(pieSize(), pieSize());

    // la torta usa le quote animate (shownShares): cresce e scivola come le barre
    // niente dati: niente torta
    let diameter = p.width - 4 - pieShadow;
    let cx = (p.width - pieShadow) / 2; // centro un po' spostato in alto a sinistra: a destra e sotto resta posto per l'ombra
    let cy = (p.height - pieShadow) / 2;

    // colore di ogni spicchio, nello stesso ordine di pieShares:
    // bottom 50% = colore 3, middle 40% = 2, top 9% = 1, top 1% = 0
    let colorOf = [3, 2, 1, 0];

    // prima l'ombra (le stesse fette, scure e spostate), poi le fette
    for (let pass = 0; pass < 2; pass++) {
      let angle = -p.HALF_PI; // si parte da ore 12
      p.stroke('#272318');
      p.strokeWeight(2);
      for (let i = 0; i < shownShares.length; i++) {
        let sweep = shownShares[i] * p.TWO_PI; // l'angolo dello spicchio: la sua quota di giro intero
        if (sweep > 0.002) { // salta gli spicchi nulli
          if (pass == 0) {
            p.fill('#272318');
            p.arc(cx + pieShadow, cy + pieShadow, diameter, diameter, angle, angle + sweep, p.PIE);
          } else {
            p.fill(pieColor(colorOf[i]));
            p.arc(cx, cy, diameter, diameter, angle, angle + sweep, p.PIE);
          }
        }
        angle += sweep; // il prossimo spicchio parte dove finisce questo
      }
    }

    // tooltip: compare solo con il mouse su una fetta (e non quando il riquadro delle informazioni copre la torta)
    let slice = -1;
    if (pieOver) slice = pieSliceAt(p.mouseX, p.mouseY, cx, cy, diameter / 2);
    if (slice >= 0) showPieTip(slice, p.winMouseX, p.winMouseY);
    else pieTip.removeClass('visible');
  };
}