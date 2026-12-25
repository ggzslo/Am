// Gestaltungsregeln der Bedienoberfläche: Cockpitschrift B612, dunkler Gerätelack,
// Papierweiß für Text, Signalorange nur für das, was gerade zählt.
export const S = {
  grund: '#15181a', flaeche: '#1f2325', flaeche2: '#2a2f32', linie: '#3d4447', alu: '#a9b0b3', papier: '#ece7db', leise: '#98a09f',
  orange: '#ff7a1f', orangeDunkel: '#b4500f', gruen: '#7fb069', gelb: '#e8b83a', rot: '#d9523b', oliv: '#7c8557', blau: '#6fa3b8'
};
// B612 hat gleich breite Ziffern; der dritte Wert kennzeichnet Zahlenfelder
export const schrift = (g, fett = false) => `${fett ? 700 : 400} ${g}px B612, sans-serif`;
