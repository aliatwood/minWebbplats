"use strict";

//Hämtar referenser till HTML-element
const mainList = document.getElementById("mainnavlist");
const playChannel = document.getElementById("playchannel");
const info = document.getElementById("info");
const playButton = document.getElementById("playbutton");
const numRows = document.getElementById("numrows");
const radioPlayer = document.getElementById("radioplayer");

//// Visar antal träffar elementet (valfri del)
document.getElementById("shownumrows").style.display = "block";
//Lyssnar på ändring av värdet i numrows och laddar om kanaler
numRows.addEventListener("change", () => {
    loadChannels();
})

//Skapar en variabel för att spara kanaler som hämtas från API:et
let channels = [];

//Funktion för att hämta kanaler från Sveriges Radios öppna API
function loadChannels() {
    mainList.innerHTML = "<li>Laddar kanaler..</li>";

    //Använder fetch för att hämta json-data från API:et och la till &pagination=false för att hämta alla kanaler
    fetch("https://api.sr.se/api/v2/channels?format=json&pagination=false")
    .then(response => {
        if (!response.ok) throw new Error("Nätverksfel: " + response.status); // Om nätverksanropet misslickas, kastas felet.
        return response.json(); // Annars returneras json datan
    })

    .then(data=> { // Sparar kanalerna i en variabel
        channels = data.channels || [];
        console.log("Hämtade kanaler:", channels); // Visar kanalerna i konsolen

        const max = parseInt(numRows.value) || channels.length; //Max antal kanaler som visas beroende på användarens val

        mainList.innerHTML = ""; // Tömmer laddningsmeddelandet
        for (let i = 0; i < max; i++) { //Loopa bara upp till max istället för channels.length
            const channel = channels[i];
            const li = document.createElement("li"); // Skapar ett nytt list element
            li.textContent = channel.name; // Lägger kanalens namn som värdet på li
            li.title = channel.tagline || "Ingen beskrivning"; // Visar kanalbeskrivning vid mouseover
            li.addEventListener("click", () =>{
                getSchedule(channel.id); // Anropar funktionen som hämtar tablån för den valda kanalen
            })
            mainList.appendChild(li); // Lägger till li i html
        }

        populatePlayChannel();
        showCurrentPrograms();// Lägger till visning av aktuella program direkt på startsidan
    })
    .catch(error => { // Visar felet i konsolen om något är fel
        console.error("fel vid hämtning av kanaler: " + error)
        mainList.innerHTML = "<li>Kunde inte läsa kanaler - se konsol för fel.</li>"; //Visar felmeddelande i menyn.
    });
}

// Funktion som hämtar programtablån för vald kanal
function getSchedule(channelId) {
    info.innerHTML = "<p>Laddar Programtablå...</p>"; // Visar laddningsmeddelande

    // Skapa dagens datum i formatet YYYY-MM-DD
    let today = new Date();
    let year = today.getFullYear();
    let month = ("0" + (today.getMonth() + 1)).slice(-2);
    let day = ("0" + today.getDate()).slice(-2);
    let dateStr = year + "-" + month + "-" + day; //Skapar dagens datum som YYYY-MM-DD

    // Skapar url för schemat och lägger till pagination=false för att få ALLA program för dagen
    let url = "https://api.sr.se/api/v2/scheduledepisodes?channelid=" + channelId + "&date=" + dateStr + "&pagination=false&format=json";
    console.log("Hämtar från URL:", url);

    fetch(url)
    .then(function(response) {
        if (!response.ok) throw new Error("Nätverksfel: " + response.status); //Felhantering
        return response.json();
    })
    .then(function(data) {
        let schedule = data.schedule || []; // Sparar schemat
        console.log("Totalt antal program:", schedule.length);
        let now = new Date();

        // Filtrerar bort program som redan slutat.
        let upcomingSchedule = schedule.filter(function(program) {
            let endTimeMs = parseInt(program.endtimeutc.replace("/Date(", "").replace(")/", ""));
            let endTime = new Date(endTimeMs);
            return endTime > now; //Behåller bara program som ej har slutat
        });

        console.log("Kommande program:", upcomingSchedule.length);
        showSchedule(upcomingSchedule); // Visar kommande program
    })
    .catch(function(error) {
        console.error("Fel vid hämtning av tablå:", error);
        info.innerHTML = "<p>Kunde inte läsa programtablå - se konsol för fel.</p>";
    });
}

//Egen funktion som visar program som spelas just nu
function showCurrentPrograms() {
    const now = new Date(); //Date objekt för aktuell tidpunkt
    info.innerHTML = "<p>Laddar aktuella program..</p>"; //Visar ett meddelande i info-diven medan programmen hämtas
    let channelsToCheck = channels.slice(0, 5); // Hämtar de 5 första kanalerna
    let programsAdded = false; //Flagga för att veta om vi lagt till något program

    // Loopar igenom varje kanal i channelsToCheck
    for (let i = 0; i < channelsToCheck.length; i++) {
        let channel = channelsToCheck[i]; //Hämtar aktuell kanal i loopen
        let url = "https://api.sr.se/api/v2/scheduledepisodes?channelid=" + channel.id + "&pagination=false&format=json"; //Skapar URL för att hämta programtablå för denna kanal, utan pagination

        fetch(url)// Använder fetch för att hämta JSON-data från API:et
        .then(function(response) {
            if (!response.ok) throw new Error("Nätverksfel: " + response.status);// Kastar fel om nätverksanropet misslyckas
            return response.json(); //Konverterar svaret till JSON
        })
        .then(function(data) {
            let schedule = data.schedule || []; //Sparar schemat, eller tom array om inget finns

            let currentProgram = null; //Variabel för att hålla programmet som pågår just nu
            for (let j = 0; j < schedule.length; j++) {
                let program = schedule[j]; //Tar ett program i taget

                // Konverterar start- och sluttid från API:ets UTC-format till millisekunder
                let startTimeMs = parseInt(program.starttimeutc.replace("/Date(", "").replace(")/", ""));
                let endTimeMs = parseInt(program.endtimeutc.replace("/Date(", "").replace(")/", ""));

                // Skapar Date-objekt från millisekunderna
                let startTime = new Date(startTimeMs);
                let endTime = new Date(endTimeMs);

                  // Kollar om programmet pågår just nu
                if (now >= startTime && now <= endTime) {
                    currentProgram = program; // Sparar programmet som pågår
                    break; //Stoppar loopen när vi hittat ett pågående program
                }
            }

            // Om ett program hittades ska det skrivas ut
            if (currentProgram) {
                if (!programsAdded) {
                    info.innerHTML = "";
                    programsAdded = true;
                }
                let article = document.createElement("article"); // Skapar ett article-element

                // Formaterar starttiden som svensk tid (HH:mm)
                let startTimeStr = new Date(parseInt(currentProgram.starttimeutc.replace("/Date(", "").replace(")/", ""))).toLocaleTimeString('sv-SE', {hour: "2-digit", minute: "2-digit"});

                // Formaterar sluttiden som svensk tid (HH:mm)
                let endTimeStr = new Date(parseInt(currentProgram.endtimeutc.replace("/Date(", "").replace(")/", ""))).toLocaleTimeString('sv-SE', {hour: "2-digit", minute: "2-digit"});

                // Skapar HTML-innehåll för programmet
                article.innerHTML =
                    "<h3>" + currentProgram.title + "</h3>" + //Programtitel
                    "<h4>" + (currentProgram.subtitle || "") + "</h4>" + // Undertitel, om den finns
                    "<h5>" + startTimeStr + " - " + endTimeStr + " | " + channel.name + "</h5>" + // Tider + kanalnamn
                    "<p>" + (currentProgram.description || "Ingen beskrivning") + "</p>"; // Beskrivning

                info.appendChild(article); //Lägger till article i info-diven på sidan
            }
        })
        .catch(function(error) {
            console.error("Fel vid hämtning av aktuellt program för kanal: " + channel.name, error);
        });
    }
}


// Funktion som visar programtablån i HTML
function showSchedule(schedule) {
    info.innerHTML = ""; //Tömmer info-diven
    if (schedule.length === 0) { //Om inga program finns
        info.innerHTML = "<p>Inga kommande program hittades.</p>"; //Meddelande visas
        return; //Funktionen avslutas
    }
    for (let i = 0; i < schedule.length; i++) { //Loopar igeno varje program
        let program = schedule[i]; //Sparar aktuellt program i en variabel
        let article = document.createElement("article"); //Skapar ett <article>-element för programmet

        //Konverterar start och sluttid från API:ets UTC-format till millisekunder
        let startTimeMs = parseInt(program.starttimeutc.replace("/Date(", "").replace(")/", ""));
        let endTimeMs = parseInt(program.endtimeutc.replace("/Date(", "").replace(")/", ""));
        
        let startTime = new Date(startTimeMs);
        let endTime = new Date(endTimeMs);
        
        // Formaterar tider till svensk lokal tid, HH:mm
        let startTimeStr = startTime.toLocaleTimeString("sv-SE", {hour: "2-digit", minute: "2-digit"});
        let endTimeStr = endTime.toLocaleTimeString("sv-SE", {hour: "2-digit", minute: "2-digit"});

        // Skapar HTML-innehåll för article-elementet med titel, undertitel, tider och beskrivning
        article.innerHTML = "<h3>" + program.title + "</h3>" +
                            "<h4>" + (program.subtitle || "") + "</h4>" +
                            "<h5>" + startTimeStr + " - " + endTimeStr + "</h5>" +
                            "<p>" + (program.description || "Ingen beskrivning") + "</p>";
        info.appendChild(article); //Lägger in article-elementet i info-diven
    }
}

// Valfri del, funktion som fyller playChannel drop-dow
function populatePlayChannel() {
    playChannel.innerHTML = ""; //Tömmer tidigare options
    for (let i = 0; i < channels.length; i++) {
        const option = document.createElement("option"); //Skapar ett option element
        option.value = channels[i].id; //Sätter värdet till kanalens id
        option.textContent = channels[i].name; //Visar kanalens namn i drop-down
        playChannel.appendChild(option); //Läggr til option i drop-down
    }
}
//Valfri del, klick-event för playButton
playButton.addEventListener("click", function() {
    let selectedId = playChannel.value; //Hämtar id för vald kanal
    if (!selectedId) return; //om ingen kanal är vald ska den ej göra något

    let selectedChannel = null; //Variabel för vald kanal
    for (let i = 0; i < channels.length; i++) {
        if (channels[i].id == selectedId) {
            selectedChannel = channels[i]; //Hittar vald kanal
            break;
        }
    }
    if (!selectedChannel) return; //om kanal ej hittas ska den ej göra något

    // Skapar HTML för audio-spelaren
    let audioHTML = '<audio controls autoplay>' + 
                    '<source src="' + selectedChannel.liveaudio.url + '"type="audio/mpeg">' + 
                    'Din webbläsare stöder ej audio.' + 
                    '</audio>';
    radioPlayer.innerHTML = audioHTML; // Lägger in spelaren i HTML
});

// Funktionen körs när sidan är laddad
document.addEventListener("DOMContentLoaded", () => {
    loadChannels();//Laddar kanaler och tablån
});