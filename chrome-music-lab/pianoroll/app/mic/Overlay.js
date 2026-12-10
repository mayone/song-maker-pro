/**
 * Copyright 2016 Google Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */


function map_range(value, low1, high1, low2, high2) {
    return low2 + (high2 - low2) * (value - low1) / (high1 - low1);
}

// The time in seconds of the first sample louder than 0.01, the same
// threshold as the onset of the 2016 Recorder.js
function getOnset(buffer) {
    var data = buffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) {
        if (Math.abs(data[i]) > 0.01) {
            return i / buffer.sampleRate;
        }
    }
    return 0;
}

define(["../../style/mic.scss", "./Waveform", "tone"],
	function (micStyle, Waveform, Tone) {
        //const SimpleSynth = Tone.PolySynth;

	var MicOverlay = function(container, meterButton){

		this._element = document.createElement("DIV");
		this._element.id = "MicOverlay";
        container.appendChild(this._element);
        this._element.style.pointerEvents = 'none';

		this._closeButton = document.createElement("DIV");
		this._closeButton.id = "Cancel";
		this._closeButton.classList.add("Button");
		this._closeButton.classList.add("icon-svg_close-button");
		this._element.style.pointerEvents = 'auto';
		this._element.appendChild(this._closeButton);
        this._closeButton.addEventListener("click", this.cancel.bind(this));

		/**
		 *  if the thing is recording now
		 *  @type  {Boolean}
		 */
		this.isRecording = false;

		/**
		 *  the element to scale with the meter
		 */
		this._meterButton = meterButton;

		/**
		 *  the buffer recorder
		 */
		this._recorder = new Tone.Recorder();
        //this._recorder.onended = this.close.bind(this);
        
        this._meter = new Tone.Meter();
        this._fft = new Tone.FFT();
        this._isCancelled = false;


		/**
		 *  The waveform drawer
		 *  @type  {Waveform}
		 */
		this._waveform = new Waveform(this._element);


		/**
		 *  the onclose event
		 */
		this.onclose = function(){};


		/**
		 *  called when cancel is hit
		 */
		this.oncancel = function(){};

		/**
		 *  called when the mic is denied
		 */
		this.ondenied = function(){};

		/**
		 *  the animation frame id;
		 */
        this._animationFrame = -1;
        
        this.meterArray = []

		/**
		 *  the duration of the sample
		 */
		this.duration = 0;

		/**
		 *  the recorded buffer
		 */
		this.buffer = this._recorder.audioBuffer;

		/**
		 *  the onset of the start of the recorded buffer
		 */
		this.onset = 0;

		/**
		 *  the countdown interval
		 */
		this._countDownNumber = 0;

		/**
		 *  metronome tick sound
		 */
		this._countDownSynth = new Tone.Synth().toDestination().set("envelope.release", 0.1);

	};

	MicOverlay.prototype.activateMicrophone = function() {
		//start the microphone
        //this._recorder.activate();
	};

	MicOverlay.prototype.open = function() {
        // A second click while the browser asks for the mic or the countdown runs
        // would open another stream and start the recorder twice
        if (this._mic) {
            return;
        }
        this._isCancelled = false;
		//start the microphone
		this._waveform.clear();
        this._element.classList.add("Visible");
        var mic = this._mic = new Tone.UserMedia().connect(this._recorder);
        mic.open().then(() => {
            // The overlay was cancelled while the browser asked for the mic
            if (this._mic !== mic) {
                mic.close();
                return;
            }
            this.meter();
			this._countDownNumber = 0;
			this.countDown();

        }).catch(e => {
            if (this._mic !== mic) {
                return;
            }
            // promise is rejected when the user doesn't have or allow mic access.
            // Cancel, not close: oncancel switches back to the previous sound, and
            // close would keep the sampler, which has no recording to play
            this.cancel();
            var samplerBtn = document.getElementById('Sampler');
            samplerBtn.classList.remove('Active');
            samplerBtn.style.opacity = 0.5;
            samplerBtn.style.pointerEvents = 'none';
        });



		// this._recorder.open(function(){
		// }.bind(this), function(){
		// 	this.close();
		// 	this.ondenied();
		// }.bind(this));
	};

	MicOverlay.prototype.countDown = function(){
		if (this._countDownNumber === 0){
			this._countDownSynth.triggerAttackRelease("C5", 0.05);
			//this._countDownSynth.triggerAttackRelease("C6", 0.125, "+0.125");
			this._countDownTimeout = setTimeout(this.start.bind(this), 1000);
		} 
        this._countDownNumber--;
	};

	MicOverlay.prototype.close = function() {
		this.stop();
		this._element.classList.remove("Visible");
		cancelAnimationFrame(this._animationFrame);
		clearTimeout(this._countDownTimeout);
        this._waveform.clear();
		this.onclose();
	};

	MicOverlay.prototype.cancel = function() {
        this.stop();
        this._element.classList.remove("Visible");
        this._isCancelled = true;
		cancelAnimationFrame(this._animationFrame);
		clearTimeout(this._countDownTimeout);
		this._waveform.clear();
		this.oncancel();
    };
    
    
	MicOverlay.prototype.meter = function() {
		this._animationFrame = requestAnimationFrame(this.meter.bind(this));
        var meterVal = this._meter.getValue();
        let scale = map_range(meterVal, -40, 0, 1, 3)
        if (scale < 1) {
            scale = 1;
        }
        if (scale > 3) {
            scale = 3;
        }
		var transformString = "scale("+(scale).toString()+")";
		this._meterButton.style.transform = transformString;
        this._meterButton.style.webkitTransform = transformString;
        
		if (this.isRecording){
            
            if (isFinite(meterVal)) {
                if (this.firstStarted) {
                    this.firstStarted = false;
                    this.startTime = new Date().getTime();
                }
                this.meterArray.push(meterVal)
                const currentTime = new Date().getTime() - this.startTime;
			    this._waveform.draw(this.meterArray, (currentTime / 1000) / 5);
            }
		}
	};

	MicOverlay.prototype.start = function() {
        this.isRecording = true;
        this.firstStarted = true;
        this._isCancelled = false;
		// this._recorder.start(function(){
		// 	this._waveform.start();
        // }.bind(this));
        this._recorder.start();
        this._mic.connect(this._meter);
        this._mic.connect(this._fft);
        this.meter();
	};

	MicOverlay.prototype.stop = async function() {
		this.isRecording = false;
		// this.recordButton.classList.remove("Active");
		//this._recorder.stop();
        //get the duration
		this.duration = this._recorder.duration;
        // The recorder never started when the mic was blocked or the countdown
        // was cancelled, and Tone.Recorder.stop() would reject
        if (this._recorder.state !== "started") {
            this.closeMic();
            return;
        }
        const recording = await this._recorder.stop();
        this.closeMic();
        let fileReader = new FileReader();
        const audioContext = new AudioContext();
        fileReader.onloadend = () => {
            const arrayBuffer = fileReader.result
            // Convert array buffer into audio buffer
            audioContext.decodeAudioData(arrayBuffer, (audioBuffer) => {
                this.buffer = audioBuffer;
                this.onset = getOnset(audioBuffer);
                // const player = new Tone.Player(audioBuffer).toDestination();
                // player.start(0)
                this.onclose();
            })
        }
        if (this._isCancelled) {
            return;
        }
        fileReader.readAsArrayBuffer(recording);
	};

	MicOverlay.prototype.closeMic = function() {
		// Stop the mic tracks and disconnect them from the recorder, so the
		// browser's mic indicator turns off and the next recording has 1 stream
		if (this._mic) {
			this._mic.dispose();
			this._mic = null;
		}
	};

	return MicOverlay;
});