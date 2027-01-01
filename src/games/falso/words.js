/**
 * Le parole segrete di Falso d'Autore: parola | indizio per il falsario. Si devono poter disegnare un pezzo alla volta, da
 * più persone, e i primi tratti non devono bastare a capire.
 * L'indizio ha un legame evidente con la parola, ma deve andare bene anche per molte altre.
 */
export const WORDS = `
fenicottero|uccello
giraffa|savana
elefante|savana
pinguino|ghiaccio
coccodrillo|fiume
polpo|mare
squalo|mare
balena|mare
medusa|mare
tartaruga|animale
lumaca|giardino
riccio|bosco
pavone|uccello
struzzo|uccello
gufo|bosco
pipistrello|notte
cammello|deserto
canguro|australia
maiale|fattoria
mucca|fattoria
pecora|fattoria
gallina|fattoria
cavallo|fattoria
bassotto|animale domestico
gatto|animale domestico
topo|cantina
coniglio|prato
serpente|deserto
ragno|soffitta
farfalla|primavera
ape|primavera
granchio|spiaggia
cigno|lago
rana|stagno
dinosauro|preistoria
drago|fiaba
unicorno|fiaba
sirena|leggenda
fantasma|spavento
vampiro|mostro
strega|fiaba
zombie|mostro
mummia|mostro
alieno|spazio
robot|futuro
angelo|chiesa
diavolo|religione
pirata|mare
ninja|combattimento
cavaliere|medioevo
re|medioevo
clown|circo
mago|spettacolo
cuoco|ristorante
astronauta|spazio
sposa|cerimonia
bagnino|spiaggia
ballerina|teatro
pugile|sport
surfista|sport
sciatore|sport
pescatore|lago
giocoliere|circo
babbo natale|inverno
pupazzo di neve|inverno
spaventapasseri|campagna
nano da giardino|prato
pinocchio|fiaba
biancaneve|fiaba
statua della libertà|viaggio
gioconda|museo
torre di pisa|monumento
torre eiffel|monumento
colosseo|monumento
piramide|deserto
castello|medioevo
faro|costa
igloo|polo
mulino a vento|campagna
chiesa|piazza
tenda|vacanza
casa sull'albero|bambini
isola deserta|mare
vulcano|natura
arcobaleno|cielo
fulmine|cielo
cactus|pianta
albero di natale|salotto
girasole|campagna
fungo|bosco
banana|frutta
ananas|frutta
anguria|frutta
fragola|frutta
ciliegie|frutta
uva|frutta
carota|orto
peperoncino|orto
pannocchia|orto
zucca|orto
pizza|cena
hamburger|panino
hot dog|panino
gelato|estate
torta di compleanno|festa
uovo al tegamino|padella
spaghetti|pranzo
sushi|ristorante
ciambella|colazione
lecca lecca|dolciumi
caffettiera|cucina
teiera|cucina
calice di vino|ristorante
boccale di birra|bar
bottiglia|cucina
candela|buio
lampadina|luce
ombrello|maltempo
occhiali|viso
orologio|polso
sveglia|camera da letto
chiave|casa
lucchetto|sicurezza
forbici|scuola
martello|attrezzi
sega|attrezzi
scala|cantina
trapano|attrezzi
pennello|arte
matita|scuola
libro|scuola
lettera|posta
zaino|scuola
valigia|viaggio
borsa|accessorio
cappello|accessorio
corona|testa
cravatta|eleganza
guanti|inverno
calzini|cassetto
scarpa col tacco|eleganza
infradito|estate
mutande|cassetto
reggiseno|biancheria
bikini|estate
pigiama|notte
papillon|eleganza
anello|gioielleria
collana|gioielleria
parrucca|travestimento
baffi|viso
dentiera|bocca
rossetto|trucco
spazzolino|bagno
vasca da bagno|acqua
gabinetto|casa
doccia|acqua
lavatrice|elettrodomestico
frigorifero|elettrodomestico
televisore|salotto
telefono|tecnologia
computer|ufficio
stampante|ufficio
macchina fotografica|vacanza
microfono|palco
chitarra|musica
pianoforte|musica
batteria|musica
violino|orchestra
tromba|orchestra
bicicletta|due ruote
motocicletta|due ruote
automobile|strada
trattore|campagna
autobus|città
treno|viaggio
aereo|viaggio
elicottero|volo
mongolfiera|volo
razzo|spazio
barca a vela|mare
sottomarino|mare
monopattino|città
carrozzina|neonato
sedia a dondolo|veranda
divano|salotto
letto|camera
altalena|parco
scivolo|parco
giostra|luna park
ruota panoramica|luna park
ombrellone|spiaggia
castello di sabbia|estate
pallone|sport
racchetta|sport
canestro|sport
bowling|serata
biliardo|bar
dado|gioco
scacchiera|gioco
aquilone|cielo
palloncino|festa
regalo|festa
bomba|esplosione
cannone|guerra
spada|medioevo
arco e freccia|caccia
ghigliottina|esecuzione
bara|cimitero
teschio|cimitero
semaforo|strada
fontana|piazza
panchina|parco
cassetta delle lettere|posta
bidone della spazzatura|strada
specchio|bagno
telecomando|salotto
ventilatore|estate
bilancia|bagno
cicogna|uccello
camaleonte|rettile
gorilla|foresta
cupido|amore
pompiere|divisa
manette|metallo
aspirapolvere|casa
scopa|casa
popcorn|cinema
phon|bagno
cimitero|silenzio
trampolino|piscina
freccette|pub
puzzle|gioco
fetta di formaggio|frigorifero
`.trim().split('\n').map(line => {
  const [word, hint] = line.split('|');
  return { word, hint };
});
