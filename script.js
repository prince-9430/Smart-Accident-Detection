let map;
let userMarker;
let userCircle;
let heatmap;

let accidentSpots = [];
let accidentMarkers = [];

let watchId = null;

const ALERT_DISTANCE_METERS = 500;

const alertSound = new Audio(
"https://actions.google.com/sounds/v1/alarms/beep_short.ogg"
);

// alert repeat control
let lastAlertTime = 0;
const ALERT_COOLDOWN = 10000;

let hospitals = [
{name:"Fortis Hospital Mohali",lat:30.7046,lng:76.7179},
{name:"Max Super Speciality Hospital",lat:30.7210,lng:76.7380},
{name:"Civil Hospital Phase 6",lat:30.7020,lng:76.7250},
{name:"GMCH Sector 32 Chandigarh",lat:30.7200,lng:76.7680}
];

let hospitalMarker=null;

function initMap(){

const defaultLocation = {lat:30.7046,lng:76.7179};

map = new google.maps.Map(
document.getElementById("map"),
{
zoom:13,
center:defaultLocation,
disableDefaultUI:true,
styles: [
    { elementType: "geometry", stylers: [{ color: "#242f3e" }] },
    { elementType: "labels.text.stroke", stylers: [{ color: "#242f3e" }] },
    { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
    {
        featureType: "administrative.locality",
        elementType: "labels.text.fill",
        stylers: [{ color: "#d59563" }],
    },
    {
        featureType: "poi",
        elementType: "labels.text.fill",
        stylers: [{ color: "#d59563" }],
    },
    {
        featureType: "poi.park",
        elementType: "geometry",
        stylers: [{ color: "#263c3f" }],
    },
    {
        featureType: "poi.park",
        elementType: "labels.text.fill",
        stylers: [{ color: "#6b9a76" }],
    },
    {
        featureType: "road",
        elementType: "geometry",
        stylers: [{ color: "#38414e" }],
    },
    {
        featureType: "road",
        elementType: "geometry.stroke",
        stylers: [{ color: "#212a37" }],
    },
    {
        featureType: "road",
        elementType: "labels.text.fill",
        stylers: [{ color: "#9ca5b3" }],
    },
    {
        featureType: "road.highway",
        elementType: "geometry",
        stylers: [{ color: "#746855" }],
    },
    {
        featureType: "road.highway",
        elementType: "geometry.stroke",
        stylers: [{ color: "#1f2835" }],
    },
    {
        featureType: "road.highway",
        elementType: "labels.text.fill",
        stylers: [{ color: "#f3d19c" }],
    },
    {
        featureType: "transit",
        elementType: "geometry",
        stylers: [{ color: "#2f3948" }],
    },
    {
        featureType: "transit.station",
        elementType: "labels.text.fill",
        stylers: [{ color: "#d59563" }],
    },
    {
        featureType: "water",
        elementType: "geometry",
        stylers: [{ color: "#17263c" }],
    },
    {
        featureType: "water",
        elementType: "labels.text.fill",
        stylers: [{ color: "#515c6d" }],
    },
    {
        featureType: "water",
        elementType: "labels.text.stroke",
        stylers: [{ color: "#17263c" }],
    },
]
}
);

const trafficLayer = new google.maps.TrafficLayer();
trafficLayer.setMap(map);

loadAccidentData();
startTracking();
initVoiceAssistant();

}

window.initMap = initMap;

async function loadAccidentData(){

    try{
        // Fetch data from the local JSON file.
        // Agar aapka backend server chal raha hai, toh aap isse vapas badal sakte hain:
        // const response = await fetch("http://127.0.0.1:5000/api/accidents");
        const response = await fetch("accidentData.json");
        if (!response.ok) {
            throw new Error(`Could not find or load accidentData.json. Status: ${response.status}`);
        }
const data = await response.json();

accidentSpots=data;

const heatmapData=[];

accidentSpots.forEach(spot=>{

const position = new google.maps.LatLng(
spot.lat,
spot.lng
);

heatmapData.push(position);

const marker = new google.maps.Marker({

position:{lat:spot.lat,lng:spot.lng},

map:map,

icon:"http://maps.google.com/mapfiles/ms/icons/red-dot.png",

title:spot.description

});

const info = new google.maps.InfoWindow({

content:`<b>${spot.description}</b>`

});

marker.addListener("mouseover",()=>{

info.open(map,marker);

triggerHoverAlert();

});

marker.addListener("mouseout",()=>{

info.close();

});

marker.addListener("click",()=>{

info.open(map,marker);

});

accidentMarkers.push(marker);

});

heatmap = new google.maps.visualization.HeatmapLayer({

data:heatmapData,

map:map,

radius:50

});

}catch(e){

        console.error("Error loading accident data:", e);
        alert("Accident data load nahi ho saka. Kripya 'accidentData.json' file check karein.");

}

}

function startTracking(){

    if(navigator.geolocation){
        // Try to get location immediately
        navigator.geolocation.getCurrentPosition(updateUserLocation, handleLocationError, { enableHighAccuracy: true });

        // Then watch for changes
        watchId = navigator.geolocation.watchPosition(
            updateUserLocation,
            handleLocationError,
            {
                enableHighAccuracy:true,
                timeout: 10000,
                maximumAge: 0
            }
        );
    } else {
        alert("Geolocation is not supported by this browser.");
    }

}

function updateUserLocation(position){

const userLat = position.coords.latitude;
const userLng = position.coords.longitude;
const speed = position.coords.speed; // in meters/second

const userPos = {lat:userLat,lng:userLng};

if(!userMarker){

userMarker = new google.maps.Marker({

position:userPos,

map:map,

title:"You are here",

icon:{
path:google.maps.SymbolPath.CIRCLE,
scale:10,
fillColor:"#4285F4",
fillOpacity:1,
strokeWeight:2,
strokeColor:"white"
}

});

userCircle = new google.maps.Circle({

strokeColor:"#4285F4",

strokeOpacity:0.3,

strokeWeight:1,

fillColor:"#4285F4",

fillOpacity:0.1,

map:map,

center:userPos,

radius:ALERT_DISTANCE_METERS

});

map.setCenter(userPos);

}else{

userMarker.setPosition(userPos);

userCircle.setCenter(userPos);

}


// Update Speedometer
const speedValueElement = document.getElementById('speed-value');
if (speed !== null && speedValueElement) {
    // Convert m/s to km/h
    const speedKmh = (speed * 3.6).toFixed(0);
    speedValueElement.innerText = speedKmh;
} else if (speedValueElement) {
    speedValueElement.innerText = '--'; // Show placeholder if speed is not available
}

checkProximity(userLat,userLng);

findNearestHospital(userLat,userLng);

}

function getDistanceInMeters(lat1,lon1,lat2,lon2){

const R=6371e3;

const φ1 = lat1*Math.PI/180;
const φ2 = lat2*Math.PI/180;

const Δφ = (lat2-lat1)*Math.PI/180;
const Δλ = (lon2-lon1)*Math.PI/180;

const a =
Math.sin(Δφ/2)*Math.sin(Δφ/2)+
Math.cos(φ1)*Math.cos(φ2)*
Math.sin(Δλ/2)*Math.sin(Δλ/2);

const c = 2*Math.atan2(
Math.sqrt(a),
Math.sqrt(1-a)
);

return R*c;

}

function checkProximity(userLat,userLng){

for(let spot of accidentSpots){

let distance = getDistanceInMeters(
userLat,
userLng,
spot.lat,
spot.lng
);

if(distance<=ALERT_DISTANCE_METERS){

triggerWarning();

break;

}

}

}

function triggerWarning(){

let now = Date.now();

if(now - lastAlertTime > ALERT_COOLDOWN){

lastAlertTime = now;

alertSound.currentTime = 0;
alertSound.play().catch(e=>console.log(e));

speechSynthesis.cancel();
speechSynthesis.speak(
new SpeechSynthesisUtterance(
"Warning. Accident prone area ahead. Please drive carefully."
)
);

// show warning banner
const banner = document.getElementById("warning-banner");
if(banner){
banner.classList.remove("hidden");
}

}

}

function triggerHoverAlert(){
    // This is a lightweight alert for hover, it does not use the main cooldown or banner.
    alertSound.currentTime = 0;
    alertSound.play().catch(e=>console.log(e));

    speechSynthesis.cancel();
    speechSynthesis.speak(
        new SpeechSynthesisUtterance("Warning. Accident prone area ahead. Please drive carefully.") // Shorter message for hover
    );

    // show warning banner on hover as well
    const banner = document.getElementById("warning-banner");
    if(banner){
        banner.classList.remove("hidden");
    }
}

function dismissWarning(){

const banner = document.getElementById("warning-banner");

if(banner){
banner.classList.add("hidden");
}

}

async function reportAccident() {
    if (!userMarker) {
        alert("Waiting for location to report a spot.");
        return;
    }
    const currentPos = userMarker.getPosition();
    const newReport = {
        lat: currentPos.lat(),
        lng: currentPos.lng(),
        description: "User Reported Spot"
    };

    // Browser se direct server file mein save nahi kar sakte.
    // Yeh spot sirf aapke current session ke liye map par add hoga.

    // Local spots array mein add karein
    accidentSpots.push(newReport);
    
    // Report kiye gaye spot ke liye naya marker banayein
    const marker = new google.maps.Marker({
        position: newReport,
        map: map,
        icon: "http://maps.google.com/mapfiles/ms/icons/red-dot.png",
        title: newReport.description
    });
    accidentMarkers.push(marker);

    // Heatmap mein naya spot add karein
    const heatmapData = heatmap.getData();
    heatmapData.push(new google.maps.LatLng(newReport.lat, newReport.lng));
    heatmap.setData(heatmapData);

    // User ko inform karein
    alert("Accident spot report ho gaya hai. Yeh aapke current session ke liye map par dikhega.");

}

// --- SOS & Other Header Button Functionality ---

function triggerSOS() {
    const modal = document.getElementById('sos-modal');
    if (modal) {
        modal.classList.remove('hidden');
    }
}

function closeSOSModal() {
    const modal = document.getElementById('sos-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

function callAmbulance() {
    console.log("Calling Ambulance...");
    window.location.href = 'tel:108'; // Standard ambulance number in India
    closeSOSModal();
}

function callPolice() {
    console.log("Calling Police...");
    window.location.href = 'tel:112'; // Standard emergency number in India
    closeSOSModal();
}

function callPersonalContact() {
    if (!userMarker) {
        alert("Waiting for GPS location...");
        return;
    }

    const pos = userMarker.getPosition();
    const lat = pos.lat();
    const lng = pos.lng();
    const mapLink = `https://www.google.com/maps?q=${lat},${lng}`;
    const message = `🚨 SOS! I need help immediately. My location: ${mapLink}`;

    // Check local storage for saved number
    let number = localStorage.getItem('safeRoad_sosNumber');

    // If not found, prompt user and save it
    if (!number) {
        number = prompt("Enter Emergency Contact Number (This will be saved for future):", "");
        if (number) {
            localStorage.setItem('safeRoad_sosNumber', number);
        }
    }

    if (number) {
        // iOS uses '&' for body, Android uses '?'
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
        let smsUrl = `sms:${number}?body=${encodeURIComponent(message)}`;
        if (isIOS) {
            smsUrl = `sms:${number}&body=${encodeURIComponent(message)}`;
        }
        window.location.href = smsUrl;
    }
    closeSOSModal(); // Close modal after action
}

function configureSOS() {
    const current = localStorage.getItem('safeRoad_sosNumber');
    const val = prompt("Update Emergency Contact Number:", current || "");
    if (val) {
        localStorage.setItem('safeRoad_sosNumber', val);
        alert("SOS Number Updated!");
    }
}

function shareLocation() {
    if (!userMarker) {
        alert("Waiting for location...");
        return;
    }
    const pos = userMarker.getPosition();
    const lat = pos.lat();
    const lng = pos.lng();
    const mapLink = `https://www.google.com/maps?q=${lat},${lng}`;
    const message = `I am using SafeRoad. Here is my live location: ${mapLink}`;
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
}

function findNearestHospital(userLat,userLng){

let nearest=null;

let minDist=999999;

hospitals.forEach(h=>{

let d=getDistanceInMeters(
userLat,
userLng,
h.lat,
h.lng
);

if(d<minDist){

minDist=d;

nearest=h;

}

});

if(nearest){

if(hospitalMarker){

hospitalMarker.setMap(null);

}

hospitalMarker = new google.maps.Marker({

position:{lat:nearest.lat,lng:nearest.lng},

map:map,

icon:"http://maps.google.com/mapfiles/ms/icons/hospitals.png",

title:"Nearest Hospital: "+nearest.name

});

}

}

function handleLocationError(){

alert("Location permission denied");

}

function testLocation(){

if(!map){
alert("Map not ready yet");
return;
}

const testLat = 30.7046;
const testLng = 76.7179;

const testPos = {lat:testLat,lng:testLng};

map.setCenter(testPos);

if(userMarker){
userMarker.setPosition(testPos);
}

if(userCircle){
userCircle.setCenter(testPos);
}

checkProximity(testLat,testLng);

document.getElementById("status").innerHTML =
`Simulation Mode: ${testLat}, ${testLng}`;

}

// --- Voice Assistant ---
function initVoiceAssistant() {
    if ('webkitSpeechRecognition' in window) {
        const recognition = new webkitSpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onstart = function() {
            const indicator = document.getElementById('voice-indicator');
            if(indicator) indicator.classList.remove('hidden');
        };

        recognition.onend = function() {
            // Restart if it stops (always listening)
            recognition.start();
        };

        recognition.onresult = function(event) {
            const transcript = event.results[event.results.length - 1][0].transcript.trim().toLowerCase();
            console.log("Voice Command:", transcript);

            if (transcript.includes("report")) {
                reportAccident();
            } else if (transcript.includes("help") || transcript.includes("sos") || transcript.includes("emergency")) {
                triggerSOS();
            } else if (transcript.includes("dismiss") || transcript.includes("stop")) {
                dismissWarning();
            }
        };

        recognition.start();
    } else {
        console.log("Voice recognition not supported in this browser.");
    }
}