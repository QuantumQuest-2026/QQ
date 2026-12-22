// Quantum Quest — interactive tools
const $ = (id) => document.getElementById(id);

function showResult(element, label, headline, message) {
  element.innerHTML = `<span class="result-label">${label}</span><strong>${headline}</strong><p>${message}</p>`;
}

$("waterForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const people = Number($("waterPeople").value);
  const perPerson = Number($("waterUse").value);
  if (!Number.isFinite(people) || !Number.isFinite(perPerson) || people < 1 || perPerson < 1) return;
  const total = people * perPerson;
  showResult($("waterResult"), "ESTIMATED HOUSEHOLD USE", `${total.toLocaleString()} L <small>/ day</small>`,
    `That is approximately ${(total * 30).toLocaleString()} litres per 30-day month. Try shorter showers, full laundry loads and fixing leaks.`);
});

$("energyForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const watts = Number($("watts").value);
  const hours = Number($("hours").value);
  const rate = Number($("rate").value);
  if (![watts, hours, rate].every(Number.isFinite) || watts <= 0 || hours <= 0 || hours > 24 || rate < 0) return;
  const dailyKwh = watts * hours / 1000;
  const dailyCost = dailyKwh * rate;
  const name = $("appliance").value.trim() || "This appliance";
  showResult($("energyResult"), "ESTIMATED DAILY USE", `${dailyKwh.toFixed(2)} <small>kWh / day</small>`,
    `${name}: approx. ₹${dailyCost.toFixed(2)} per day and ₹${(dailyCost * 30).toFixed(2)} per 30 days. Actual bills may include other charges.`);
});

const wasteGuidance = {
  paper: ["Paper & cardboard", "Keep it clean and dry, then place it in your local paper-recycling collection. Follow your area's recycling rules."],
  plastic: ["Plastic bottle", "Empty and rinse it if required locally. Check the resin/recycling symbol and place it in an accepted plastic-recycling stream."],
  food: ["Organic / compostable waste", "Collect fruit and vegetable scraps separately for composting or your local wet-waste collection. Avoid mixing in plastic."],
  glass: ["Glass recycling", "Empty the jar or bottle and use a designated glass collection point where available. Wrap broken glass securely and label it before disposal."],
  battery: ["Battery — special collection", "Do not put batteries in regular household bins or burn them. Keep terminals from touching and take them to an authorised battery collection point."],
  "e-waste": ["Electronic waste", "Do not place electronics in regular waste. Hand them to an authorised e-waste collection centre or take-back programme."],
  sanitary: ["Sanitary waste", "Wrap it securely and follow local municipal instructions. Do not put sanitary waste into recycling or compost bins."],
  mixed: ["Residual / mixed waste", "If it cannot be safely separated or accepted for recycling, follow your local residual-waste disposal guidance. Keep hazardous items separate."]
};
$("wasteButton").addEventListener("click", () => {
  const [title, message] = wasteGuidance[$("wasteItem").value];
  showResult($("wasteResult"), "DISPOSAL GUIDANCE", title, message);
});

const emergencyGuidance = {
  fire: ["Fire or smoke", "Leave immediately using the safest exit. Stay low under smoke, do not use lifts, and call your local emergency number from a safe place. Never re-enter a burning building."],
  medical: ["Medical emergency", "Check that the scene is safe. Call your local emergency number, follow the dispatcher's instructions, and do not move a seriously injured person unless there is immediate danger. Give first aid only within your training."],
  earthquake: ["Earthquake", "DROP, COVER and HOLD ON. Protect your head and neck, stay away from windows, and remain indoors until shaking stops. If outside, move to an open area away from buildings and power lines."],
  flood: ["Flood or rising water", "Move to higher ground and follow official evacuation instructions. Never walk, swim or drive through floodwater. Avoid downed power lines and do not return until authorities say it is safe."],
  heat: ["Extreme heat", "Move to a cool or shaded place, drink water regularly, and reduce strenuous activity. Confusion, fainting or very hot skin can signal heat stroke: seek emergency medical help immediately."]
};
$("emergencyButton").addEventListener("click", () => {
  const [title, message] = emergencyGuidance[$("emergencyType").value];
  showResult($("emergencyResult"), "SAFETY FIRST", title, message);
});

const menuToggle = $("menuToggle");
const mainNav = $("mainNav");
menuToggle.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});
mainNav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => {
  mainNav.classList.remove("open");
  menuToggle.setAttribute("aria-expanded", "false");
}));
$("year").textContent = new Date().getFullYear();

// Camera-based common-object recognition. This is an assistive guide, not a
// material-identification system; ambiguous items are deliberately flagged.
(() => {
  const video = $("wasteCamera");
  const canvas = $("wasteCanvas");
  const startButton = $("startCamera");
  const scanButton = $("scanObject");
  const stopButton = $("stopCamera");
  const status = $("cameraStatus");
  const result = $("cameraResult");
  if (!video || !navigator.mediaDevices?.getUserMedia) {
    status.textContent = "Camera access is not available in this browser. Use the Waste Manager item selector instead.";
    startButton.disabled = true;
    return;
  }

  let stream = null;
  let detector = null;
  let loadingModel = null;

  const disposalMap = {
    bottle: {name:"Bottle detected", description:"The camera sees a bottle-shaped object, but cannot confirm whether it is plastic or glass. Check the material and recycling symbol; empty it and use the locally accepted plastic or glass recycling stream.", bin:"Dry recyclable waste — only after confirming the material and local acceptance", key:"plastic"},
    cup: {name:"Cup detected", description:"A cup-shaped object was detected. It may be paper, plastic, coated paper or reusable material; the camera cannot tell which.", bin:"Check the material first; clean accepted material goes to dry recycling, otherwise residual waste", key:"mixed"},
    book: {name:"Book / paper item detected", description:"This looks like a book or paper-based item. Keep it dry; remove non-paper parts if practical and accepted locally.", bin:"Dry paper recycling / collection", key:"paper"},
    cell_phone: {name:"Mobile phone detected", description:"Electronic devices contain components that should not enter household waste. Keep it intact and use an authorised take-back or e-waste collection point.", bin:"E-waste — authorised collection only", key:"e-waste"},
    laptop: {name:"Laptop detected", description:"This is electronic waste. Do not put it in regular bins; use an authorised e-waste collection or manufacturer take-back programme.", bin:"E-waste — authorised collection only", key:"e-waste"},
    keyboard: {name:"Keyboard detected", description:"This is electronic waste and should be sent to an authorised e-waste collection point.", bin:"E-waste — authorised collection only", key:"e-waste"},
    mouse: {name:"Computer mouse detected", description:"This is electronic waste. Keep it separate from household waste and use an authorised collection point.", bin:"E-waste — authorised collection only", key:"e-waste"},
    tv: {name:"Television detected", description:"A television is electronic waste. Arrange authorised e-waste collection; do not dismantle it yourself.", bin:"E-waste — authorised collection only", key:"e-waste"},
    orange: {name:"Fruit detected", description:"Fruit scraps are biodegradable. Keep them separate from plastic and other dry waste; compost where available.", bin:"Wet / organic waste or home compost", key:"food"},
    banana: {name:"Fruit detected", description:"Fruit peels and scraps are biodegradable. Keep them separate for composting or local wet-waste collection.", bin:"Wet / organic waste or home compost", key:"food"},
    apple: {name:"Fruit detected", description:"Fruit scraps are biodegradable. Keep them separate for composting or local wet-waste collection.", bin:"Wet / organic waste or home compost", key:"food"}
  };

  async function loadDetector() {
    if (detector) return detector;
    if (!loadingModel) {
      loadingModel = (async () => {
        if (!window.cocoSsd) throw new Error("The object-detection model did not load. Check your internet connection and reload the page.");
        return window.cocoSsd.load();
      })();
    }
    detector = await loadingModel;
    return detector;
  }

  startButton.addEventListener("click", async () => {
    startButton.disabled = true;
    status.textContent = "Requesting camera permission…";
    try {
      stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}}, audio:false});
      video.srcObject = stream;
      await video.play();
      scanButton.disabled = false;
      stopButton.disabled = false;
      status.textContent = "Camera is on. Place one object clearly in view and select Detect object.";
    } catch (error) {
      startButton.disabled = false;
      status.textContent = error.name === "NotAllowedError" ? "Camera permission was denied. Allow camera access in your browser settings and try again." : "Could not start the camera. Check that a camera is connected and that this page is served over HTTPS or localhost.";
    }
  });

  scanButton.addEventListener("click", async () => {
    if (!stream || !video.videoWidth) return;
    scanButton.disabled = true;
    status.textContent = "Loading detector and analysing the image…";
    try {
      const model = await loadDetector();
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
      const predictions = await model.detect(canvas);
      const best = predictions.filter(item => item.score >= 0.55).sort((a,b) => b.score-a.score)[0];
      if (!best) {
        showResult(result, "CAMERA RESULT", "No clear object detected", "Try better lighting, move closer, and scan one object against a plain background. You can also choose the item manually in Waste Manager.");
      } else {
        const guidance = disposalMap[best.class];
        if (guidance) {
          showResult(result, `DETECTED · ${Math.round(best.score*100)}% MODEL CONFIDENCE`, guidance.name, `${guidance.description} Suggested destination: ${guidance.bin}.`);
          $("wasteItem").value = guidance.key;
        } else {
          const readable = best.class.replaceAll("_", " ");
          showResult(result, `DETECTED · ${Math.round(best.score*100)}% MODEL CONFIDENCE`, readable.charAt(0).toUpperCase()+readable.slice(1), `The camera recognised this object, but cannot confidently determine its material or the correct bin. Check its material and local rules, or select the closest item manually in Waste Manager.`);
        }
      }
      status.textContent = "Scan complete. Model confidence is not a guarantee of correct material or disposal classification.";
    } catch (error) {
      showResult(result, "DETECTION UNAVAILABLE", "Could not analyse this image", error.message || "Please try again or use the manual item selector.");
      status.textContent = "Detection failed. You can still use the manual Waste Manager.";
    } finally {
      scanButton.disabled = false;
    }
  });

  function stopCamera() {
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    scanButton.disabled = true;
    stopButton.disabled = true;
    startButton.disabled = false;
    status.textContent = "Camera stopped. Start it again whenever you want to scan another item.";
  }
  stopButton.addEventListener("click", stopCamera);
  window.addEventListener("pagehide", stopCamera);
})();
