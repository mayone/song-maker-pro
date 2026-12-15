// Perform mobile touchstart operations
(function () {
  var ua = navigator.userAgent;
  var isTouch = "ontouchstart" in document.documentElement;
  var ios = ua.match(/iPhone|iPad|iPod/i);
  var outerDiv = document.createElement("div");
  var innerDiv = document.createElement("div");

  var style = document.createElement("style");
  style.innerText = "#start:active, #start:focus { transform: scale(1.1); };";
  document.head.appendChild(style);

  if (isTouch || ios) {
    outerDiv.style.top = 0;
    outerDiv.style.left = 0;
    outerDiv.style.position = "absolute";
    outerDiv.style.height = "100%";
    outerDiv.style.width = "100%";
    outerDiv.style.textAlign = "center";
    outerDiv.style.zIndex = 99999;

    innerDiv.style.borderRadius = "5px";
    innerDiv.style.font = "normal 4vmin/6vmin Poppins, Helvetica, Arial";
    innerDiv.style.color = "white";
    innerDiv.style.margin = "0 auto";
    innerDiv.style.zIndex = 999;
    innerDiv.style.textAlign = "center";
    innerDiv.style.padding = "10px";

    if (ios) {
      innerDiv.style.background = "#707070";
      innerDiv.style.marginTop = "15%";
      innerDiv.style.width = "75%";
      innerDiv.innerText =
        "Heads up — if you have your iOS device in Silent Mode, audio playback is affected. \n Tap to disimiss this message.";
    } else {
      outerDiv.style.display = "flex";
      outerDiv.style.alignItems = "center";
      outerDiv.style.background = "#fff";
      innerDiv.style.padding = "0";
      innerDiv.id = "start";
      innerDiv.style.width = "5pc";
      innerDiv.style.height = "5pc";
      innerDiv.style.display = "flex";
      innerDiv.style.alignItems = "center";
      innerDiv.style.justifyContent = "center";
      innerDiv.style.lineHeight = "5pc";
      innerDiv.style.backgroundColor = "#fff";
      innerDiv.style.boxShadow = "0 0 10px 0 rgba(0, 0, 0, 0.4)";
      innerDiv.style.borderRadius = "50%";
      innerDiv.style.color = "#646464";
      innerDiv.style.transition = "transform .05s ease-in";
      innerDiv.innerHTML =
        '<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/><path d="M0 0h24v24H0z" fill="none"/></svg>';
    }

    // Check for microphone right away
    function isGetUserMediaSupported() {
      return (
        !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ||
        !!navigator.getUserMedia ||
        !!navigator.webkitGetUserMedia ||
        !!navigator.mozGetUserMedia
      );
    }

    if (!isGetUserMediaSupported()) {
      innerDiv.innerHTML = `${innerDiv.innerText}<br /><br />The microphone is not supported in this browser. Please try Chrome Desktop or iOS Safari.`;
    }

    outerDiv.appendChild(innerDiv);
    document.body.appendChild(outerDiv);
  }

  // Check for microphone right away
  function isGetUserMediaSupported() {
    return (
      !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ||
      !!navigator.getUserMedia ||
      !!navigator.webkitGetUserMedia ||
      !!navigator.mozGetUserMedia
    );
  }

  if (!isGetUserMediaSupported()) {
    innerDiv.innerHTML = `${innerDiv.innerText}<br /><br />The microphone is not supported in this browser. Please try Chrome Desktop or iOS Safari.`;
  }

  var start = !ios && isTouch ? document.querySelector("#start") : window;

  // Bugfix: on newer ios, touchstart/touchend events are not enough to resume
  //         audio context for some reason so we need to use click instead.
  var event = !ios && isTouch ? "touchend" : "click";

  // bugfix: add dummy listener to document to enable touch events on iOS
  document.addEventListener(event, function () {});

  function firstTouch() {
    innerDiv.style.display = "none";
    outerDiv.style.display = "none";

    start.removeEventListener(event, firstTouch, false);
    start.removeEventListener("click", firstTouch, false);
  }

  start.addEventListener(event, firstTouch, false);
  // A touch-screen laptop or Chromebook also has a mouse or trackpad, which
  // sends a click but no touchend
  start.addEventListener("click", firstTouch, false);
})();
