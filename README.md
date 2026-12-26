# Cat Translator

Druk op de record knop om te praten en zeg Meow!

## Twee versies

- **2024** staat in de root en werkt nog precies zoals toen. Onderaan gluurt Boris over de rand: laat hem binnen en hij trekt de pagina naar beneden.
- **2026** staat in `remastered/`.

## Wat er nieuw is

- Boris is een 3D-kat met echte vacht. Hij kijkt je cursor na, laat zich aaien (tot hij er genoeg van heeft) en laat geen glas op tafel staan.
- De microfoon luistert naar je miauw zelf: lengte, volume, aantal en of je toon omhoog of omlaag gaat bepalen de vertaling. Er wordt niets opgenomen of verstuurd.
- Typen werkt ook: `Meow meow!`, `Meeeeeow`, `Mrow?`, `Hssss`, `Purrr`.
- Engels, Nederlands en Frans werken alle drie. Met *Swap languages* vertaal je van mens naar kat.

## Lokaal draaien

Geen build nodig. Start een server in deze map, bijvoorbeeld `npx http-server`, en open de pagina.

## Onderdelen

`language.js` bepaalt de betekenis, `sound.js` luistert en miauwt, `fur.js` en `cat.js` zijn Boris, `stage.js` legt hem precies op de pagina. `vendor/three.js` is three.js 0.188 (MIT), alleen de gebruikte delen. Lettertypes: Roboto en Abril Fatface.
