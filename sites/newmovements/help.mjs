import { translator } from "./locales.mjs";

// Help centre: short answers to the questions customers ask before and after
// buying. Every answer restates a policy published elsewhere on the site and
// links to that page, so the facts live in one place.
const SECTIONS = [
  {
    id: "sizing",
    title: ["Sizing", "Størrelser", "Größen", "Pointures"],
    items: [
      {
        popular: true,
        q: ["How do I find my size?", "Hvordan finner jeg riktig størrelse?", "Wie finde ich meine Größe?", "Comment trouver ma pointure ?"],
        a: [
          '<p>Use our <a href="/pages/size-guide">size guide</a>, with charts for sneakers, boots and loafers in EU, US and UK sizes, for women and men, and advice on how to measure your foot. On a product page, the size guide opens the chart for that style.</p>',
          '<p>Bruk <a href="/pages/size-guide">størrelsesguiden</a>. Den har tabeller for sneakers, boots og loafers i EU-, US- og UK-størrelser, for dame og herre, og råd om hvordan du måler foten. På en produktside åpner størrelsesguiden tabellen for akkurat den skotypen.</p>',
          '<p>Nutze unseren <a href="/pages/size-guide">Größenratgeber</a> mit Tabellen für Sneaker, Boots und Loafer in EU-, US- und UK-Größen für Damen und Herren sowie Tipps zum Messen deines Fußes. Auf einer Produktseite öffnet der Größenratgeber die Tabelle für genau diesen Schuhtyp.</p>', '<p>Consultez notre <a href="/pages/size-guide">guide des tailles</a>, avec des tableaux pour les sneakers, boots et mocassins en pointures EU, US et UK, pour femme et homme, ainsi que des conseils pour mesurer votre pied. Sur une page produit, le guide des tailles ouvre le tableau du modèle concerné.</p>',
        ],
      },
      {
        q: ["My size is sold out. When will it be back?", "Størrelsen min er utsolgt. Når kommer den tilbake?", "Meine Größe ist ausverkauft. Wann kommt sie wieder?", "Ma pointure est épuisée. Quand sera-t-elle de retour ?"],
        a: [
          "<p>Choose “Notify me when my size is back” on the product page. We send you one email when that size is in stock again. The request expires after 180 days and does not sign you up for the newsletter.</p>",
          "<p>Velg «Varsle meg når størrelsen er tilbake» på produktsiden. Da får du én e-post når størrelsen er på lager igjen. Varselet gjelder i 180 dager og melder deg ikke på nyhetsbrevet.</p>",
          "<p>Wähle auf der Produktseite „Benachrichtige mich, wenn meine Größe wieder da ist“. Wir schicken dir eine E-Mail, sobald die Größe wieder verfügbar ist. Die Anfrage gilt 180 Tage und meldet dich nicht für den Newsletter an.</p>", "<p>Choisissez « Me prévenir quand ma pointure est de retour » sur la page produit. Nous vous envoyons un seul e-mail lorsque cette pointure est de nouveau en stock. La demande expire au bout de 180 jours et ne vous inscrit pas à la newsletter.</p>",
        ],
      },
      {
        q: ["What if I am between sizes or unsure?", "Hva om jeg er mellom to størrelser eller usikker?", "Was, wenn ich zwischen zwei Größen liege oder unsicher bin?", "Que faire si je suis entre deux pointures ou si j’hésite ?"],
        a: [
          '<p>Email <a href="mailto:store@newmovements.com">store@newmovements.com</a> or visit our store in Oslo, and we will help you find the right fit. If the size is wrong, exchanges are free.</p>',
          '<p>Send en e-post til <a href="mailto:store@newmovements.com">store@newmovements.com</a> eller kom innom butikken vår i Oslo, så hjelper vi deg å finne riktig størrelse. Passer den ikke, er bytte gratis.</p>',
          '<p>Schreib an <a href="mailto:store@newmovements.com">store@newmovements.com</a> oder besuche unseren Laden in Oslo, und wir helfen dir bei der richtigen Größe. Passt sie nicht, ist der Umtausch kostenlos.</p>', '<p>Écrivez à <a href="mailto:store@newmovements.com">store@newmovements.com</a> ou passez dans notre boutique à Oslo : nous vous aiderons à trouver la bonne pointure. Si la pointure ne convient pas, l’échange est gratuit.</p>',
        ],
      },
    ],
  },
  {
    id: "order",
    title: ["Order", "Bestilling", "Bestellung", "Commande"],
    items: [
      {
        popular: true,
        q: ["Where can I see my order?", "Hvor ser jeg bestillingen min?", "Wo sehe ich meine Bestellung?", "Où puis-je voir ma commande ?"],
        a: [
          '<p>Sign in on <a href="/pages/returns">My account</a> with a link we email you. There you can see your orders, returns, gift cards and discount codes.</p>',
          '<p>Logg inn på <a href="/pages/returns">Min side</a> med en lenke vi sender deg på e-post. Der ser du bestillinger, returer, gavekort og rabattkoder.</p>',
          '<p>Melde dich unter <a href="/pages/returns">Mein Konto</a> mit einem Link an, den wir dir per E-Mail schicken. Dort siehst du deine Bestellungen, Rücksendungen, Geschenkkarten und Rabattcodes.</p>', '<p>Connectez-vous sur <a href="/pages/returns">Mon compte</a> avec un lien que nous vous envoyons par e-mail. Vous y retrouverez vos commandes, vos retours, vos cartes cadeaux et vos codes de réduction.</p>',
        ],
      },
      {
        q: ["Can I change or cancel my order?", "Kan jeg endre eller kansellere bestillingen?", "Kann ich meine Bestellung ändern oder stornieren?", "Puis-je modifier ou annuler ma commande ?"],
        a: [
          '<p>Email <a href="mailto:store@newmovements.com">store@newmovements.com</a> with your order number as soon as possible, and we will see what we can do. Once the order has shipped, you can use our free returns and exchanges.</p>',
          '<p>Send en e-post til <a href="mailto:store@newmovements.com">store@newmovements.com</a> med ordrenummeret så raskt som mulig, så ser vi hva vi kan gjøre. Er bestillingen sendt, kan du bruke gratis retur og bytte.</p>',
          '<p>Schreib so schnell wie möglich an <a href="mailto:store@newmovements.com">store@newmovements.com</a> mit deiner Bestellnummer, und wir sehen, was wir tun können. Ist die Bestellung schon versendet, kannst du die kostenlose Rückgabe und den Umtausch nutzen.</p>', '<p>Écrivez au plus vite à <a href="mailto:store@newmovements.com">store@newmovements.com</a> en indiquant votre numéro de commande, et nous verrons ce que nous pouvons faire. Une fois la commande expédiée, vous pouvez profiter de nos retours et échanges gratuits.</p>',
        ],
      },
      {
        q: ["How do I pay?", "Hvordan betaler jeg?", "Wie bezahle ich?", "Comment payer ?"],
        a: [
          "<p>Payment is completed on our secure payment page. The payment methods available for your delivery country are shown in checkout.</p>",
          "<p>Du betaler på vår sikre betalingsside. Betalingsmåtene som gjelder for ditt leveringsland, vises i kassen.</p>",
          "<p>Die Zahlung erfolgt auf unserer sicheren Zahlungsseite. Die für dein Lieferland verfügbaren Zahlungsarten siehst du im Checkout.</p>", "<p>Le paiement s’effectue sur notre page de paiement sécurisé. Les moyens de paiement disponibles pour votre pays de livraison s’affichent lors du paiement.</p>",
        ],
      },
      {
        q: ["Do you sell gift cards?", "Selger dere gavekort?", "Gibt es Geschenkkarten?", "Vendez-vous des cartes cadeaux ?"],
        a: [
          '<p>Yes. <a href="/pages/gift-cards">Buy a gift card</a> online and use it in our webshop.</p>',
          '<p>Ja. <a href="/pages/gift-cards">Kjøp gavekort</a> på nett og bruk det i nettbutikken.</p>',
          '<p>Ja. <a href="/pages/gift-cards">Kaufe eine Geschenkkarte</a> online und löse sie in unserem Webshop ein.</p>', '<p>Oui. <a href="/pages/gift-cards">Achetez une carte cadeau</a> en ligne et utilisez-la sur notre boutique en ligne.</p>',
        ],
      },
    ],
  },
  {
    id: "shipping",
    title: ["Shipping", "Frakt", "Versand", "Livraison"],
    items: [
      {
        q: ["How is my order delivered?", "Hvordan blir bestillingen levert?", "Wie wird meine Bestellung geliefert?", "Comment ma commande est-elle livrée ?"],
        a: [
          "<p>In Norway we deliver with DHL Express, PostNord or Bring. PostNord delivery is free; the price of the others is shown in checkout. Other destinations are delivered with DHL Express. DHL Express always delivers to your door. The delivery estimate is shown in checkout.</p>",
          "<p>I Norge leverer vi med DHL Express, PostNord eller Bring. Levering med PostNord er gratis, og prisen på de andre ser du i kassen. Til andre land sender vi med DHL Express. DHL Express leveres alltid på døren. Forventet leveringstid vises i kassen.</p>",
          "<p>In Norwegen liefern wir mit DHL Express, PostNord oder Bring. Die Lieferung mit PostNord ist kostenlos, den Preis der anderen siehst du im Checkout. In andere Länder versenden wir mit DHL Express. DHL Express liefert immer bis an die Haustür. Die voraussichtliche Lieferzeit siehst du im Checkout.</p>", "<p>En Norvège, nous livrons avec DHL Express, PostNord ou Bring. La livraison PostNord est gratuite ; le prix des autres s’affiche lors du paiement. Les autres destinations sont livrées par DHL Express. DHL Express livre toujours à votre porte. Le délai de livraison estimé s’affiche lors du paiement.</p>",
        ],
      },
      {
        q: ["Which countries do you ship to?", "Hvilke land sender dere til?", "In welche Länder liefert ihr?", "Dans quels pays livrez-vous ?"],
        a: [
          "<p>Choose your delivery country at the top of the page to see the prices, currency and free-delivery threshold that apply there.</p>",
          "<p>Velg leveringsland øverst på siden for å se priser, valuta og grensen for gratis frakt som gjelder der.</p>",
          "<p>Wähle oben auf der Seite dein Lieferland, um die dort geltenden Preise, die Währung und die Grenze für kostenlosen Versand zu sehen.</p>", "<p>Choisissez votre pays de livraison en haut de la page pour voir les prix, la devise et le seuil de livraison gratuite qui s’y appliquent.</p>",
        ],
      },
      {
        popular: true,
        q: ["Will I pay taxes or duties on delivery?", "Må jeg betale toll eller avgifter ved levering?", "Muss ich bei der Lieferung Steuern oder Zoll zahlen?", "Vais-je payer des taxes ou des droits de douane à la livraison ?"],
        a: [
          '<p>No. All orders are shipped Delivery Duty Paid (DDP), so all applicable duties and costs are included in the price. Your order is not subject to any additional charges when you receive the parcel. Read our <a href="/policies/shipping-policy">shipping policy</a>.</p>',
          '<p>Nei. Alle bestillinger sendes fortollet (DDP), så all toll og alle avgifter er inkludert i prisen. Du betaler ingenting ekstra når du mottar pakken. Les <a href="/policies/shipping-policy">fraktvilkårene</a>.</p>',
          '<p>Nein. Alle Bestellungen werden Delivery Duty Paid (DDP) versendet, d. h. alle anfallenden Zölle und Kosten sind im Preis enthalten. Bei der Zustellung des Pakets fallen keine zusätzlichen Gebühren an. Lies unsere <a href="/policies/shipping-policy">Versandbedingungen</a>.</p>', '<p>Non. Toutes les commandes sont expédiées en Delivery Duty Paid (DDP) : l’ensemble des droits et frais applicables est inclus dans le prix. Aucun frais supplémentaire ne vous sera demandé à la réception du colis. Consultez notre <a href="/policies/shipping-policy">politique de livraison</a>.</p>',
        ],
      },
    ],
  },
  {
    id: "returns",
    title: ["Returns & exchanges", "Retur og bytte", "Rückgabe & Umtausch", "Retours et échanges"],
    items: [
      {
        q: ["What is your return policy?", "Hva er returvilkårene?", "Wie lauten die Rückgabebedingungen?", "Quelle est votre politique de retour ?"],
        a: [
          "<p>You have 30 days from delivery to return or exchange an online purchase, and return shipping is free. The shoes must be in new condition, with the original packaging and labels, so try them on indoors first.</p><p><strong>Christmas:</strong> orders placed from 1 to 24 December 2026 can be returned or exchanged until 31 January 2027.</p><p><strong>Bought in our store?</strong> Bring the shoes and your receipt to NM Community Center at Steen & Strøm in Oslo, and we’ll handle the return or exchange there. You don’t need an email address or to sign in. If you can’t come by, email the receipt number or a photo of the receipt to <a href=\"mailto:store@newmovements.com\">store@newmovements.com</a>.</p>",
          "<p>Du har 30 dager fra levering til å returnere eller bytte et kjøp på nett, og returfrakten er gratis. Skoene må være i ny stand, med originalemballasje og merkelapper, så prøv dem innendørs først.</p><p><strong>Julehandel:</strong> bestillinger lagt inn fra 1. til 24. desember 2026 kan returneres eller byttes frem til 31. januar 2027.</p><p><strong>Kjøpt i butikken?</strong> Ta med skoene og kvitteringen til NM Community Center på Steen & Strøm i Oslo, så ordner vi retur eller bytte der. Du trenger ikke e-postadresse eller å logge inn. Kan du ikke komme innom, send kvitteringsnummeret eller et bilde av kvitteringen til <a href=\"mailto:store@newmovements.com\">store@newmovements.com</a>.</p>",
          "<p>Du hast ab Lieferung 30 Tage Zeit, einen Online-Kauf zurückzugeben oder umzutauschen, und die Rücksendung ist kostenlos. Die Schuhe müssen neuwertig sein, mit Originalverpackung und Etiketten. Probiere sie deshalb zuerst drinnen an.</p><p><strong>Weihnachten:</strong> Bestellungen vom 1. bis 24. Dezember 2026 können bis zum 31. Januar 2027 zurückgegeben oder umgetauscht werden.</p><p><strong>Im Laden gekauft?</strong> Bring die Schuhe und den Kassenbon ins NM Community Center bei Steen & Strøm in Oslo, dort kümmern wir uns um Rückgabe oder Umtausch. Du brauchst keine E-Mail-Adresse und musst dich nicht anmelden. Wenn du nicht vorbeikommen kannst, schick die Bonnummer oder ein Foto des Kassenbons an <a href=\"mailto:store@newmovements.com\">store@newmovements.com</a>.</p>", "<p>Vous disposez de 30 jours à compter de la livraison pour retourner ou échanger un achat en ligne, et le retour est gratuit. Les chaussures doivent être à l’état neuf, avec leur emballage et leurs étiquettes d’origine : essayez-les donc d’abord à l’intérieur.</p><p><strong>Noël :</strong> les commandes passées du 1er au 24 décembre 2026 peuvent être retournées ou échangées jusqu’au 31 janvier 2027.</p><p><strong>Acheté en boutique ?</strong> Apportez les chaussures et votre ticket de caisse au NM Community Center chez Steen & Strøm à Oslo, et nous nous occupons du retour ou de l’échange sur place. Pas besoin d’adresse e-mail ni de connexion. Si vous ne pouvez pas passer, envoyez le numéro du ticket ou une photo à <a href=\"mailto:store@newmovements.com\">store@newmovements.com</a>.</p>",
        ],
      },
      {
        popular: true,
        q: ["How do I return or exchange?", "Hvordan returnerer eller bytter jeg?", "Wie funktioniert Rückgabe oder Umtausch?", "Comment effectuer un retour ou un échange ?"],
        a: [
          '<p>Register your return or exchange on <a href="/pages/returns">Returns &amp; exchanges</a> with your email address and order number. Norwegian orders get a PostNord QR code right away, with no printer needed; for other countries we email you the instructions. Put the shoe box inside an outer bag or box, and never stick the label on the shoe box itself.</p>',
          '<p>Meld retur eller bytte på <a href="/pages/returns">Retur og bytte</a> med e-postadressen og ordrenummeret ditt. Norske bestillinger får en QR-kode fra PostNord med en gang, uten skriver. Til andre land sender vi instruksjoner på e-post. Legg skoesken i en ytre pose eller eske, og fest aldri etiketten direkte på skoesken.</p>',
          '<p>Melde deine Rückgabe oder deinen Umtausch unter <a href="/pages/returns">Rückgabe &amp; Umtausch</a> mit deiner E-Mail-Adresse und Bestellnummer an. Bestellungen aus Norwegen erhalten sofort einen PostNord-QR-Code, ganz ohne Drucker; für andere Länder schicken wir dir die Anleitung per E-Mail. Verpacke den Schuhkarton in einer äußeren Tüte oder Schachtel und klebe das Etikett nie direkt auf den Schuhkarton.</p>', '<p>Enregistrez votre retour ou échange sur <a href="/pages/returns">Retours et échanges</a> avec votre adresse e-mail et votre numéro de commande. Les commandes norvégiennes reçoivent immédiatement un code QR PostNord, sans imprimante ; pour les autres pays, nous vous envoyons les instructions par e-mail. Placez la boîte à chaussures dans un sac ou un carton d’expédition, et ne collez jamais l’étiquette directement sur la boîte à chaussures.</p>',
        ],
      },
      {
        q: ["When will I get my refund?", "Når får jeg pengene tilbake?", "Wann erhalte ich meine Erstattung?", "Quand vais-je recevoir mon remboursement ?"],
        a: [
          '<p>Once we have received and approved the return, allow up to 14 business days for the refund. Read our <a href="/policies/refund-policy">refund policy</a>.</p>',
          '<p>Når vi har mottatt og godkjent returen, kan det ta opptil 14 virkedager før pengene er tilbake. Les <a href="/policies/refund-policy">returvilkårene</a>.</p>',
          '<p>Sobald wir die Rücksendung erhalten und geprüft haben, dauert die Erstattung bis zu 14 Werktage. Lies unsere <a href="/policies/refund-policy">Erstattungsrichtlinie</a>.</p>', '<p>Une fois le retour reçu et validé, comptez jusqu’à 14 jours ouvrés pour le remboursement. Consultez notre <a href="/policies/refund-policy">politique de remboursement</a>.</p>',
        ],
      },
    ],
  },
  {
    id: "care",
    title: ["Care", "Skopleie", "Pflege", "Entretien"],
    items: [
      {
        q: ["How do I care for my shoes?", "Hvordan steller jeg skoene mine?", "Wie pflege ich meine Schuhe?", "Comment entretenir mes chaussures ?"],
        a: [
          '<p>Each product page lists the materials of that pair. These are the basics.</p><p><strong>Every pair</strong></p><ul><li>Brush off dirt after wear, and let wet shoes dry at room temperature, never on a radiator or by a heater.</li><li>Rotate between pairs so each one can rest and dry, and use shoe trees or paper to keep the shape.</li><li>Use a shoehorn, and loosen the laces before you take your shoes off.</li><li>Store them in a cool, dry place away from direct sunlight.</li></ul><p><strong>Boots, Allrounder Y and Norwegian Sneaker</strong> – clean with lukewarm water and a little mild soap, using a cloth or sponge, and let them dry. If the shoe has leather, finish with shoe grease or wax, then a waterproofing spray. Technical textile without leather goes straight to waterproofing.</p><p><strong>Smooth leather</strong> – wipe or brush after wear. When the leather looks dry, apply a thin layer of neutral cream, grease or wax, let it absorb and buff.</p><p><strong>Suede and nubuck</strong> – treat with a waterproofing spray before the first wear and refresh it regularly. Brush gently once dry to lift the nap, and use a suede eraser on dry marks rather than liquid cleaners.</p><p><strong>Technical textiles and vegan materials</strong> – spot-clean with a damp cloth and mild soap. No bleach, solvents or washing machine. Finish with a waterproofing spray.</p><p><strong>Wool lining</strong> – air the shoes out after wear and let the wool dry naturally.</p><p><strong>Rubber soles</strong> – wipe with a damp cloth and mild soap, especially after salt and slush.</p><p>We use and recommend <a href="/products/organotex-waterproofing-spray">Organotex waterproofing spray</a>. For the full treatment, read our <a href="/pages/shoe-care">care guide</a>, or visit the <a href="/pages/contact-us">Oslo store</a> for advice and a complimentary shoeshine.</p>',
          '<p>Hver produktside viser materialene i akkurat det paret. Dette er det grunnleggende.</p><p><strong>Alle sko</strong></p><ul><li>Børst av skitt etter bruk, og la våte sko tørke i romtemperatur, aldri på en radiator eller ved en ovn.</li><li>Bytt mellom flere par så hvert par får hvile og tørke, og bruk skoblokker eller papir for å holde formen.</li><li>Bruk skohorn, og løsne lissene før du tar av deg skoene.</li><li>Oppbevar dem kjølig og tørt, unna direkte sollys.</li></ul><p><strong>Boots, Allrounder Y og Norwegian Sneaker</strong> – vask med lunkent vann og litt mild såpe med en klut eller svamp, og la skoene tørke. Har skoen skinn, avslutter du med skofett eller voks og deretter impregnering. Teknisk tekstil uten skinn går rett på impregnering.</p><p><strong>Glatt skinn</strong> – tørk eller børst av etter bruk. Når skinnet ser tørt ut, smører du på et tynt lag nøytral krem, skofett eller voks, lar det trekke inn og polerer.</p><p><strong>Semsket skinn og nubuk</strong> – impregner før første gangs bruk og frisk opp jevnlig. Børst forsiktig når skoene er tørre for å reise luven, og bruk et semskviskelær på tørre flekker i stedet for flytende rens.</p><p><strong>Teknisk tekstil og veganske materialer</strong> – flekkrens med en fuktig klut og mild såpe. Ikke bruk blekemiddel, løsemidler eller vaskemaskin. Avslutt med impregnering.</p><p><strong>Ullfôr</strong> – luft skoene etter bruk og la ullen tørke av seg selv.</p><p><strong>Gummisåler</strong> – tørk av med en fuktig klut og mild såpe, særlig etter salt og slaps.</p><p>Vi bruker og anbefaler <a href="/products/organotex-waterproofing-spray">Organotex impregneringsspray</a>. Les hele <a href="/pages/shoe-care">pleieguiden</a>, eller kom innom <a href="/pages/contact-us">butikken i Oslo</a> for råd og gratis skopuss.</p>',
          '<p>Auf jeder Produktseite stehen die Materialien genau dieses Paars. Das sind die Grundlagen.</p><p><strong>Für jedes Paar</strong></p><ul><li>Bürste den Schmutz nach dem Tragen ab und lass nasse Schuhe bei Raumtemperatur trocknen, nie auf der Heizung oder am Ofen.</li><li>Wechsle zwischen mehreren Paaren, damit jedes ruhen und trocknen kann, und halte die Form mit Schuhspannern oder Papier.</li><li>Nutze einen Schuhlöffel und lockere die Schnürsenkel, bevor du die Schuhe ausziehst.</li><li>Bewahre sie kühl und trocken auf, ohne direktes Sonnenlicht.</li></ul><p><strong>Boots, Allrounder Y und Norwegian Sneaker</strong> – mit lauwarmem Wasser und etwas milder Seife mit einem Tuch oder Schwamm reinigen und trocknen lassen. Hat der Schuh Leder, folgen Schuhfett oder Wachs und danach ein Imprägnierspray. Technisches Textil ohne Leder wird direkt imprägniert.</p><p><strong>Glattleder</strong> – nach dem Tragen abwischen oder abbürsten. Wenn das Leder trocken aussieht, eine dünne Schicht neutrale Creme, Fett oder Wachs auftragen, einziehen lassen und polieren.</p><p><strong>Velours und Nubuk</strong> – vor dem ersten Tragen imprägnieren und regelmäßig auffrischen. Im trockenen Zustand sanft bürsten, um den Flor aufzurichten, und trockene Flecken mit einem Velours-Radierer statt mit flüssigen Reinigern behandeln.</p><p><strong>Technische Textilien und vegane Materialien</strong> – punktuell mit einem feuchten Tuch und milder Seife reinigen. Kein Bleichmittel, keine Lösungsmittel, keine Waschmaschine. Zum Schluss imprägnieren.</p><p><strong>Wollfutter</strong> – die Schuhe nach dem Tragen auslüften und die Wolle natürlich trocknen lassen.</p><p><strong>Gummisohlen</strong> – mit einem feuchten Tuch und milder Seife abwischen, besonders nach Salz und Schneematsch.</p><p>Wir verwenden und empfehlen das <a href="/products/organotex-waterproofing-spray">Organotex Imprägnierspray</a>. Mehr dazu in unserem <a href="/pages/shoe-care">Pflegeratgeber</a>, oder besuche unseren <a href="/pages/contact-us">Store in Oslo</a> für Beratung und eine kostenlose Schuhpflege.</p>',
          '<p>Chaque fiche produit indique les matériaux de la paire. Voici l’essentiel.</p><p><strong>Pour chaque paire</strong></p><ul><li>Brossez la saleté après chaque port et laissez sécher les chaussures mouillées à température ambiante, jamais sur un radiateur ni près d’un chauffage.</li><li>Alternez entre plusieurs paires pour que chacune se repose et sèche, et gardez la forme avec des embauchoirs ou du papier.</li><li>Utilisez un chausse-pied et desserrez les lacets avant de retirer vos chaussures.</li><li>Rangez-les dans un endroit frais et sec, à l’abri de la lumière directe du soleil.</li></ul><p><strong>Boots, Allrounder Y et Norwegian Sneaker</strong> – nettoyez à l’eau tiède avec un peu de savon doux, à l’aide d’un chiffon ou d’une éponge, puis laissez sécher. Si la chaussure contient du cuir, terminez par de la graisse ou de la cire, puis un spray imperméabilisant. Le textile technique sans cuir passe directement à l’imperméabilisation.</p><p><strong>Cuir lisse</strong> – essuyez ou brossez après chaque port. Lorsque le cuir paraît sec, appliquez une fine couche de crème neutre, de graisse ou de cire, laissez pénétrer puis lustrez.</p><p><strong>Daim et nubuck</strong> – imperméabilisez avant le premier port et renouvelez régulièrement. Brossez délicatement une fois sec pour relever le velours, et utilisez une gomme à daim sur les taches sèches plutôt qu’un nettoyant liquide.</p><p><strong>Textiles techniques et matériaux vegan</strong> – nettoyez localement avec un chiffon humide et un savon doux. Pas d’eau de Javel, de solvants ni de machine à laver. Terminez par un spray imperméabilisant.</p><p><strong>Doublure en laine</strong> – aérez les chaussures après chaque port et laissez la laine sécher naturellement.</p><p><strong>Semelles en caoutchouc</strong> – essuyez avec un chiffon humide et un savon doux, surtout après le sel et la neige fondue.</p><p>Nous utilisons et recommandons le <a href="/products/organotex-waterproofing-spray">spray imperméabilisant Organotex</a>. Pour aller plus loin, lisez notre <a href="/pages/shoe-care">guide d’entretien</a>, ou passez à notre <a href="/pages/contact-us">boutique d’Oslo</a> pour des conseils et un cirage offert.</p>',
        ],
      },
      {
        q: ["Can I get help with care in the store?", "Kan jeg få hjelp med skopleie i butikken?", "Bekomme ich im Laden Hilfe bei der Pflege?", "Puis-je obtenir des conseils d’entretien en boutique ?"],
        a: [
          '<p>Yes. Visit our <a href="/pages/contact-us">Oslo store</a> for advice and a complimentary shoeshine.</p>',
          '<p>Ja. Kom innom <a href="/pages/contact-us">butikken vår i Oslo</a> for råd og gratis skopuss.</p>',
          '<p>Ja. Besuche unseren <a href="/pages/contact-us">Laden in Oslo</a> für Beratung und eine kostenlose Schuhpflege.</p>', '<p>Oui. Rendez-vous dans notre <a href="/pages/contact-us">boutique d’Oslo</a> pour des conseils et un cirage offert.</p>',
        ],
      },
    ],
  },
  {
    id: "claim",
    title: ["Claims & warranty", "Reklamasjon og garanti", "Reklamation & Garantie", "Réclamations et garantie"],
    items: [
      {
        q: ["Do New Movements shoes come with a warranty?", "Har skoene fra New Movements garanti?", "Haben New Movements Schuhe eine Garantie?", "Les chaussures New Movements sont-elles garanties ?"],
        a: [
          '<p>We make quality shoes that are built to last: designed in Oslo and handcrafted in Portugal from carefully chosen materials, by a family of shoemakers. If it’s a manufacturing fault, we’ll repair, replace or refund the shoes in line with consumer law. Our policies never limit your statutory rights. Read our <a href="/pages/warranty-policy">warranty policy</a>.</p>',
          '<p>Vi lager kvalitetssko som er bygget for å vare: designet i Oslo og håndlaget i Portugal av nøye utvalgte materialer, av en skomakerfamilie. Er det en produksjonsfeil, reparerer, erstatter eller refunderer vi skoene etter forbrukerkjøpsloven. Vilkårene våre begrenser aldri rettighetene dine etter forbrukerkjøpsloven. Les <a href="/pages/warranty-policy">garantivilkårene</a>.</p>',
          '<p>Wir machen Qualitätsschuhe, die gebaut sind, um lange zu halten: entworfen in Oslo, handgefertigt in Portugal aus sorgfältig ausgewählten Materialien, von einer Schuhmacherfamilie. Handelt es sich um einen Herstellungsfehler, reparieren, ersetzen oder erstatten wir die Schuhe gemäß dem Verbraucherrecht. Unsere Richtlinien schränken deine gesetzlichen Rechte nie ein. Lies unsere <a href="/pages/warranty-policy">Garantierichtlinie</a>.</p>',
          '<p>Nous fabriquons des chaussures de qualité, conçues pour durer : dessinées à Oslo, fabriquées à la main au Portugal avec des matériaux soigneusement choisis, par une famille de cordonniers. S’il s’agit d’un défaut de fabrication, nous réparons, remplaçons ou remboursons les chaussures conformément au droit de la consommation. Nos conditions ne limitent jamais vos droits légaux. Consultez notre <a href="/pages/warranty-policy">politique de garantie</a>.</p>',
        ],
      },
      {
        q: ["Something is wrong with my shoes. What do I do?", "Noe er galt med skoene mine. Hva gjør jeg?", "Mit meinen Schuhen stimmt etwas nicht. Was tun?", "Mes chaussures présentent un problème. Que faire ?"],
        a: [
          '<p>Stop using the shoes and email <a href="mailto:store@newmovements.com">store@newmovements.com</a> with your order number, a short description and clear photos, or bring them to our <a href="/pages/contact-us">store at Steen &amp; Strøm</a> in Oslo. We’ll look at it and get back to you.</p>',
          '<p>Slutt å bruke skoene og send en e-post til <a href="mailto:store@newmovements.com">store@newmovements.com</a> med ordrenummer, en kort beskrivelse og tydelige bilder, eller ta dem med til <a href="/pages/contact-us">butikken vår på Steen &amp; Strøm</a> i Oslo. Vi ser på saken og kommer tilbake til deg.</p>',
          '<p>Trage die Schuhe nicht weiter und schreib an <a href="mailto:store@newmovements.com">store@newmovements.com</a> mit deiner Bestellnummer, einer kurzen Beschreibung und klaren Fotos, oder bring sie in unseren <a href="/pages/contact-us">Store bei Steen &amp; Strøm</a> in Oslo. Wir sehen uns das an und melden uns bei dir.</p>',
          '<p>Cessez de porter les chaussures et écrivez à <a href="mailto:store@newmovements.com">store@newmovements.com</a> en indiquant votre numéro de commande, une courte description et des photos nettes, ou apportez-les dans notre <a href="/pages/contact-us">boutique chez Steen &amp; Strøm</a> à Oslo. Nous examinons la situation et revenons vers vous.</p>',
        ],
      },
      {
        q: ["Can my shoes be repaired?", "Kan skoene mine repareres?", "Können meine Schuhe repariert werden?", "Mes chaussures peuvent-elles être réparées ?"],
        a: [
          '<p>Often, yes. Normal wear over time, accidents and incorrect care are assessed differently from manufacturing faults, but we’ll still help: together with skilled shoemakers we can often repair worn shoes. Visit the store or send us photos, and we’ll find the best way to extend their life. Our <a href="/pages/shoe-care">care guide</a> helps your shoes last longer.</p>',
          '<p>Ofte, ja. Vanlig slitasje over tid, uhell og feil stell vurderes annerledes enn produksjonsfeil, men vi hjelper deg likevel: Sammen med dyktige skomakere kan vi ofte reparere slitte sko. Ta turen innom butikken eller send oss bilder, så finner vi ut hvordan skoene kan vare lenger. <a href="/pages/shoe-care">Pleieguiden</a> vår hjelper skoene dine å vare lenger.</p>',
          '<p>Oft ja. Normale Abnutzung, Unfälle und falsche Pflege werden anders beurteilt als Herstellungsfehler, aber wir helfen dir trotzdem: Gemeinsam mit erfahrenen Schuhmachern können wir abgenutzte Schuhe oft reparieren. Komm im Store vorbei oder schick uns Fotos, und wir finden heraus, wie deine Schuhe länger halten. Unser <a href="/pages/shoe-care">Pflegeratgeber</a> hilft, dass deine Schuhe länger halten.</p>',
          '<p>Souvent, oui. L’usure normale, les accidents et un entretien inadapté sont évalués différemment des défauts de fabrication, mais nous vous aidons quand même : avec des cordonniers expérimentés, nous pouvons souvent réparer des chaussures usées. Passez en boutique ou envoyez-nous des photos, et nous trouverons comment prolonger leur vie. Notre <a href="/pages/shoe-care">guide d’entretien</a> aide vos chaussures à durer plus longtemps.</p>',
        ],
      },
      {
        q: ["What happens to worn-out shoes?", "Hva gjør jeg med utslitte sko?", "Was passiert mit abgetragenen Schuhen?", "Que deviennent les chaussures usées ?"],
        a: [
          '<p>When they’ve truly reached the end of their life, return them through the <a href="/pages/recycle">NM Recycling Program</a> and get 20% off your next pair. The shoes go back to our manufacturers, where the materials are separated and reused.</p>',
          '<p>Når de virkelig har gjort sitt, kan du levere dem gjennom <a href="/pages/recycle">NM Recycling Program</a> og få 20 % rabatt på neste par. Skoene går tilbake til produsentene våre, der materialene skilles og brukes på nytt.</p>',
          '<p>Wenn sie wirklich am Ende sind, gib sie über das <a href="/pages/recycle">NM Recycling Program</a> zurück und erhalte 20 % Rabatt auf dein nächstes Paar. Die Schuhe gehen zurück zu unseren Herstellern, wo die Materialien getrennt und wiederverwendet werden.</p>',
          '<p>Lorsqu’elles sont vraiment en fin de vie, rapportez-les via le <a href="/pages/recycle">programme de recyclage NM</a> et obtenez 20 % de réduction sur votre prochaine paire. Les chaussures retournent chez nos fabricants, où les matériaux sont séparés et réutilisés.</p>',
        ],
      },
    ],
  },
  {
    id: "recycle",
    title: ["Recycling", "Resirkulering", "Recycling", "Recyclage"],
    keywords: "resirkulere resirkulering pant panteordning gamle sko utslitte slitte kaste levere inn sende tilbake gjenvinne recycle recycling old shoes worn out send back throw away deposit alte schuhe abgetragen recyceln zurückschicken pfand vieilles chaussures usées recycler renvoyer consigne",
    items: [
      {
        popular: true,
        q: ["How do I hand in worn-out shoes?", "Hvordan leverer jeg inn utslitte sko?", "Wie gebe ich abgetragene Schuhe ab?", "Comment rapporter des chaussures usées ?"],
        a: [
          "<p>Bring them to the NM Community Center at Steen &amp; Strøm in Oslo, or to one of our resellers. Wherever else you live, <a href=\"/pages/recycle/register\">register them online</a> and send them to us free of charge, just like a return: PostNord in Norway and DHL everywhere else.</p>",
          "<p>Ta dem med til NM Community Center på Steen &amp; Strøm i Oslo eller til en av forhandlerne våre. Bor du et annet sted, <a href=\"/pages/recycle/register\">registrerer du dem på nett</a> og sender dem gratis til oss, på samme måte som en retur: med PostNord i Norge og DHL i resten av verden.</p>",
          "<p>Bring sie ins NM Community Center bei Steen &amp; Strøm in Oslo oder zu einem unserer Händler. Wo auch immer du sonst wohnst, <a href=\"/pages/recycle/register\">registrierst du sie online</a> und schickst sie uns kostenlos, genau wie eine Rücksendung: mit PostNord in Norwegen und DHL überall sonst.</p>",
          "<p>Apportez-les au NM Community Center chez Steen &amp; Strøm à Oslo, ou chez l’un de nos revendeurs. Où que vous habitiez, vous pouvez aussi <a href=\"/pages/recycle/register\">les enregistrer en ligne</a> et nous les envoyer gratuitement, comme un retour : avec PostNord en Norvège et DHL partout ailleurs.</p>",
        ],
      },
      {
        q: ["How do I send my shoes to you?", "Hvordan sender jeg skoene til dere?", "Wie schicke ich euch meine Schuhe?", "Comment vous envoyer mes chaussures ?"],
        a: [
          "<p><a href=\"/pages/recycle/register\">Register your shoes</a>: choose the model and add a photo where the New Movements logo or name is visible, one per pair. We look at the photo and email you a free return label, usually within 1–2 working days: a PostNord QR code in Norway, a DHL label with a customs invoice everywhere else. Pack the shoes and drop the parcel off.</p>",
          "<p><a href=\"/pages/recycle/register\">Registrer skoene dine</a>: velg modell og legg ved et bilde der New Movements-logoen eller navnet synes, ett for hvert par. Vi ser på bildet og sender deg en gratis returlapp på e-post, vanligvis innen 1–2 virkedager: en QR-kode fra PostNord i Norge, og en DHL-lapp med tollfaktura i resten av verden. Pakk skoene og lever pakken.</p>",
          "<p><a href=\"/pages/recycle/register\">Registriere deine Schuhe</a>: Wähle das Modell und füge pro Paar ein Foto hinzu, auf dem das New Movements Logo oder der Name zu sehen ist. Wir sehen uns das Foto an und schicken dir ein kostenloses Rücksendeetikett per E-Mail, meist innerhalb von 1–2 Werktagen: einen PostNord-QR-Code in Norwegen, ein DHL-Etikett mit Zollrechnung überall sonst. Verpacke die Schuhe und gib das Paket ab.</p>",
          "<p><a href=\"/pages/recycle/register\">Enregistrez vos chaussures</a> : choisissez le modèle et ajoutez une photo où l’on voit le logo ou le nom New Movements, une par paire. Nous regardons la photo et vous envoyons une étiquette de retour gratuite par e-mail, généralement sous 1 à 2 jours ouvrés : un QR code PostNord en Norvège, une étiquette DHL avec facture douanière partout ailleurs. Emballez les chaussures et déposez le colis.</p>",
        ],
      },
      {
        q: ["Does it cost anything to send them?", "Koster det noe å sende dem?", "Kostet der Versand etwas?", "L’envoi est-il payant ?"],
        a: [
          "<p>No. Shipping is free, in Norway and everywhere else. Pack the shoes in a bag or box; they don’t need the original shoebox.</p>",
          "<p>Nei. Frakten er gratis, både i Norge og i resten av verden. Pakk skoene i en pose eller eske – de trenger ikke originalesken.</p>",
          "<p>Nein. Der Versand ist kostenlos, in Norwegen und überall sonst. Pack die Schuhe in eine Tüte oder einen Karton; der Originalkarton ist nicht nötig.</p>",
          "<p>Non. L’envoi est gratuit, en Norvège comme partout ailleurs. Emballez les chaussures dans un sac ou un carton ; la boîte d’origine n’est pas nécessaire.</p>",
        ],
      },
      {
        q: ["How do I get 20% off?", "Hvordan får jeg 20 % rabatt?", "Wie bekomme ich 20 % Rabatt?", "Comment obtenir 20 % de réduction ?"],
        a: [
          "<p>You get 20% off shoes for every pair you hand in: one pair gives 20%, two pairs 40%, and so on, up to 100%. All the pairs you register together go into one personal code, valid for 24 months in one order. If you post your shoes, the code arrives by email as soon as PostNord or DHL has scanned the parcel. In our store, you get the code on the spot.</p>",
          "<p>Du får 20 % rabatt på sko for hvert par du leverer inn: ett par gir 20 %, to par 40 % og så videre, opptil 100 %. Parene du registrerer samtidig, samles i én personlig kode som gjelder i 24 måneder i én bestilling. Sender du skoene i posten, får du koden på e-post så snart PostNord eller DHL har skannet pakken. I butikken vår får du koden med en gang.</p>",
          "<p>Für jedes abgegebene Paar bekommst du 20 % Rabatt auf Schuhe: ein Paar 20 %, zwei Paare 40 % und so weiter, bis zu 100 %. Alle zusammen registrierten Paare ergeben einen persönlichen Code, 24 Monate gültig für eine Bestellung. Schickst du die Schuhe per Post, bekommst du den Code per E-Mail, sobald PostNord oder DHL das Paket gescannt hat. In unserem Store bekommst du den Code sofort.</p>",
          "<p>Chaque paire rapportée vous donne 20 % de réduction sur les chaussures : une paire 20 %, deux paires 40 %, et ainsi de suite jusqu’à 100 %. Les paires enregistrées ensemble forment un seul code personnel, valable 24 mois pour une commande. Si vous envoyez vos chaussures, vous recevez le code par e-mail dès que PostNord ou DHL a scanné le colis. En boutique, vous recevez le code immédiatement.</p>",
        ],
      },
      {
        q: ["Which shoes do you accept?", "Hvilke sko tar dere imot?", "Welche Schuhe nehmt ihr an?", "Quelles chaussures acceptez-vous ?"],
        a: [
          "<p>All New Movements shoes, whatever the model, age or how worn they are. We can’t accept shoes from other brands. If your pair is just worn, it can often be repaired instead.</p>",
          "<p>Alle sko fra New Movements, uansett modell, alder eller hvor slitte de er. Sko fra andre merker kan vi dessverre ikke ta imot. Er skoene bare slitt, kan de ofte repareres i stedet.</p>",
          "<p>Alle Schuhe von New Movements, egal welches Modell, wie alt oder wie abgetragen. Schuhe anderer Marken können wir leider nicht annehmen. Sind deine Schuhe nur abgenutzt, lassen sie sich oft reparieren.</p>",
          "<p>Toutes les chaussures New Movements, quels que soient le modèle, l’âge ou l’usure. Nous ne pouvons pas accepter les chaussures d’autres marques. Si votre paire est simplement usée, elle peut souvent être réparée.</p>",
        ],
      },
      {
        q: ["What happens to the shoes?", "Hva skjer med skoene?", "Was passiert mit den Schuhen?", "Que deviennent les chaussures ?"],
        a: [
          "<p>They go back to our manufacturers, where the materials are separated, processed and reused. <a href=\"/pages/recycle\">Read more about the NM Recycling Program</a>.</p>",
          "<p>De går tilbake til produsentene våre, der materialene skilles, bearbeides og brukes på nytt. <a href=\"/pages/recycle\">Les mer om NM Recycling Program</a>.</p>",
          "<p>Sie gehen zurück zu unseren Herstellern, wo die Materialien getrennt, aufbereitet und wiederverwendet werden. <a href=\"/pages/recycle\">Mehr über das NM Recycling Program</a>.</p>",
          "<p>Elles retournent chez nos fabricants, où les matériaux sont séparés, traités et réutilisés. <a href=\"/pages/recycle\">En savoir plus sur le programme de recyclage NM</a>.</p>",
        ],
      },
    ],
  },
];

// Line icons for the help topics, drawn on a 32px grid.
const ICONS = {
  sizing: '<path d="M12 3c-3.5 0-5 4-5 9 0 4 1 6 1 9 0 3 1.5 8 5 8s4.5-3 4.5-6c0-4-1.5-5.5-1.5-10S16 3 12 3Z"/><path d="M23 3v26M23 7h3M23 11h2M23 15h3M23 19h2M23 23h3"/>',
  order: '<path d="M6 10h20l-1.5 18h-17Z"/><path d="M11 10V8a5 5 0 0 1 10 0v2"/>',
  shipping: '<path d="M3 8h16v14H3Z"/><path d="M19 13h6l4 5v4H19"/><circle cx="9" cy="24" r="2.5"/><circle cx="23" cy="24" r="2.5"/>',
  returns: '<path d="M5 12 16 7l11 5-11 5Z"/><path d="M5 12v10l11 5 11-5V12M16 17v10"/><path d="M24 3a4 4 0 1 1-3 6.5M21 5v4h4" transform="translate(0 -1)"/>',
  care: '<path d="M11 4h6v4h-6Z"/><path d="M10 8h8l2 5v15H8V13Z"/><path d="M8 17h12"/><path d="M23 10h4v18h-4Z"/><path d="M23 14h4M23 18h4M23 22h4"/>',
  recycle: '<path d="M7 16a9 9 0 0 1 15.5-6.2"/><path d="M23 4v6h-6"/><path d="M25 16a9 9 0 0 1-15.5 6.2"/><path d="M9 28v-6h6"/>',
  claim: '<path d="M16 3 6 7v8c0 7 4.5 11.5 10 14 5.5-2.5 10-7 10-14V7Z"/><path d="m11 16 3.5 3.5L21 13"/>',
};
const icon = (id) => `<svg viewBox="0 0 32 32" aria-hidden="true">${ICONS[id] || ""}</svg>`;

const pick = (list, locale) => {
  const t = translator(locale);
  return t(list[0], list[1], list[2], list[3]);
};

const CONTACT_EMAIL = "store@newmovements.com";

export function renderHelp(locale) {
  const t = translator(locale);
  const nav = SECTIONS.map((section) => `<a href="#${section.id}">${pick(section.title, locale)}</a>`).join("");
  const sections = SECTIONS.map((section) => `<section id="${section.id}" class="help-section"><h2>${icon(section.id)}${pick(section.title, locale)}</h2>${section.items.map((item) => `<details><summary>${pick(item.q, locale)}</summary><div class="help-answer">${pick(item.a, locale)}</div></details>`).join("")}</section>`).join("");
  const contact = `<section id="contact" class="help-contact"><h2>${t("Can’t find what you are looking for?", "Fant du ikke det du lette etter?", "Nicht gefunden, wonach du suchst?", "Vous ne trouvez pas ce que vous cherchez ?")}</h2><p><a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p><p>${t("Or visit our store at", "Eller besøk butikken vår i", "Oder besuche unseren Laden in der", "Ou venez nous voir en boutique :")} <a href="/pages/contact-us">Nedre Slottsgate 8, 0157 Oslo</a></p></section>`;
  return `<div class="help-page"><header class="help-header"><h1>${t("Help", "Hjelp", "Hilfe", "Aide")}</h1><p>${t("Answers about sizing, orders, delivery and returns.", "Svar om størrelser, bestilling, levering og retur.", "Antworten zu Größen, Bestellung, Lieferung und Rückgabe.", "Réponses sur les pointures, les commandes, la livraison et les retours.")}</p></header><div class="help-layout"><nav class="help-nav" aria-label="${t("Help topics", "Hjelpeemner", "Hilfethemen", "Rubriques d’aide")}">${nav}<a href="#contact">${t("Contact", "Kontakt", "Kontakt", "Contact")}</a></nav><div class="help-content">${sections}${contact}</div></div></div>`;
}

// "Need help?" launcher and panel, shown on every page except checkout steps.
// Topic tiles filter the questions; the search box filters across all of them.
export function renderHelpWidget(locale) {
  const t = translator(locale);
  const tiles = SECTIONS.map((section) => `<button type="button" data-help-topic="${section.id}">${icon(section.id)}<span>${pick(section.title, locale)}</span></button>`).join("");
  const questions = SECTIONS.flatMap((section) => section.items.map((item) => `<details data-help-item data-topic="${section.id}"${section.keywords ? ` data-keywords="${section.keywords}"` : ""}${item.popular ? " data-popular" : ""}${item.popular ? "" : " hidden"}><summary>${pick(item.q, locale)}</summary><div class="help-answer">${pick(item.a, locale)}</div></details>`)).join("");
  const faqIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7"/><circle cx="12" cy="17" r=".6"/></svg>';
  const mailIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>';
  const popularTitle = t("Popular questions", "Populære spørsmål", "Häufige Fragen", "Questions fréquentes");
  return `<button type="button" class="help-launcher" data-help-open aria-expanded="false" aria-controls="help-widget">${t("Need help?", "Trenger du hjelp?", "Brauchst du Hilfe?", "Besoin d’aide ?")}</button><aside class="help-widget" id="help-widget" data-help-widget role="dialog" aria-modal="false" aria-label="${t("Help", "Hjelp", "Hilfe", "Aide")}" hidden><header><label class="sr-only" for="help-search">${t("Search help", "Søk i hjelp", "Hilfe durchsuchen", "Rechercher dans l’aide")}</label><div class="help-search"><input id="help-search" type="search" autocomplete="off" placeholder="${t("Type your question", "Skriv spørsmålet ditt", "Gib deine Frage ein", "Saisissez votre question")}" data-help-search><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg></div><button type="button" class="help-close" data-help-close aria-label="${t("Close help", "Lukk hjelp", "Hilfe schließen", "Fermer l’aide")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></header><div class="help-widget-body"><div data-help-panel="faq"><div class="help-topics">${tiles}</div><div class="help-list-heading"><h3 data-help-list-title data-default-title="${popularTitle}">${popularTitle}</h3><button type="button" data-help-reset hidden>${t("Show popular", "Vis populære", "Häufige anzeigen", "Afficher les questions fréquentes")}</button></div><div class="help-questions">${questions}</div><p class="help-empty" data-help-empty hidden>${t("No answers matched. Try other words, or contact us.", "Fant ingen svar. Prøv andre ord, eller kontakt oss.", "Keine passenden Antworten. Versuche andere Wörter oder kontaktiere uns.", "Aucune réponse trouvée. Essayez d’autres mots ou contactez-nous.")}</p><a class="help-all-link" href="/pages/help">${t("All help topics →", "Alle hjelpeemner →", "Alle Hilfethemen →", "Toutes les rubriques d’aide →")}</a></div><div class="help-contact-panel" data-help-panel="contact" hidden><h3>${t("Get in touch", "Kontakt oss", "Kontakt", "Nous contacter")}</h3><p>${t("Didn’t find the answer? Email us and include your order number if you have one. We reply as soon as we can.", "Fant du ikke svaret? Send oss en e-post, og ta med ordrenummeret hvis du har et. Vi svarer så raskt vi kan.", "Keine Antwort gefunden? Schreib uns eine E-Mail und gib deine Bestellnummer an, falls vorhanden. Wir antworten so schnell wie möglich.", "Vous n’avez pas trouvé la réponse ? Écrivez-nous en indiquant votre numéro de commande si vous en avez un. Nous vous répondons dès que possible.")}</p><a class="help-mail-button" href="mailto:${CONTACT_EMAIL}">${mailIcon}${CONTACT_EMAIL}</a><h3>${t("Visit the store", "Besøk butikken", "Besuche den Laden", "Venir en boutique")}</h3><p>New Movements, Nedre Slottsgate 8, 0157 Oslo. ${t("Come by for sizing advice and a complimentary shoeshine.", "Kom innom for hjelp med størrelse og gratis skopuss.", "Komm vorbei für Größenberatung und eine kostenlose Schuhpflege.", "Passez nous voir pour des conseils de pointure et un cirage offert.")}</p><a href="/pages/contact-us">${t("Directions and contact →", "Veibeskrivelse og kontakt →", "Anfahrt und Kontakt →", "Itinéraire et contact →")}</a><h3>${t("Orders and returns", "Bestillinger og retur", "Bestellungen und Rückgaben", "Commandes et retours")}</h3><p>${t("See your orders or register a return with your email address and order number.", "Se bestillingene dine eller meld retur med e-postadresse og ordrenummer.", "Sieh deine Bestellungen ein oder melde eine Rückgabe mit E-Mail-Adresse und Bestellnummer an.", "Consultez vos commandes ou enregistrez un retour avec votre adresse e-mail et votre numéro de commande.")}</p><a href="/pages/returns">${t("My orders →", "Mine bestillinger →", "Meine Bestellungen →", "Mes commandes →")}</a></div></div><nav class="help-tabs" aria-label="${t("Help", "Hjelp", "Hilfe", "Aide")}"><button type="button" data-help-tab="faq" aria-pressed="true">${faqIcon}<span>FAQ</span></button><button type="button" data-help-tab="contact" aria-pressed="false">${mailIcon}<span>${t("Contact us", "Kontakt oss", "Kontakt", "Nous contacter")}</span></button></nav></aside>`;
}

export const HELP_TOPICS = SECTIONS.map((section) => section.id);
