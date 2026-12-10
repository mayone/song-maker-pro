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

define(["sound/Piano", "sound/Synth", "tone"],
function (Piano, Synth, Tone) {

	var Player = function(){

		//instances of all three instruments
		this._synth = new Synth();

		this._piano = new Piano();

		this._sampler = new Tone.Sampler().toDestination();

		this._currentInstrument = this._synth;
	};

	Player.prototype.setInstrument = function(inst, buffer){
        
		this.releaseAll();
		switch(inst){
			case "piano" : 
				this._piano.load();
				this._currentInstrument = this._piano;
				break;
			case "synth" : 
				this._currentInstrument = this._synth;
				break;
			case "sampler" : 
				this._currentInstrument = this._sampler;
				break;
		}
	};

	Player.prototype.setBuffer = function(buffer, duration, onset){
        // Start the sample at the onset, as the 2016 Sampler.js did, so each note
        // does not first play the silence before the recorded sound
        if (buffer && onset > 0) {
            var start = Math.min(Math.round(onset * buffer.sampleRate), buffer.length - 1);
            var trimmed = Tone.context.createBuffer(buffer.numberOfChannels, buffer.length - start, buffer.sampleRate);
            for (var channel = 0; channel < buffer.numberOfChannels; channel++) {
                trimmed.getChannelData(channel).set(buffer.getChannelData(channel).subarray(start));
            }
            buffer = trimmed;
        }
        this._sampler.add('C3', buffer)
	};

	Player.prototype.triggerAttackRelease = function(note, duration, time, velocity){
		//make it quieter and randomize the velocity slightly
		velocity = velocity * 0.5 + Math.random() * 0.5;
		velocity *= 0.5;
		this._currentInstrument.triggerAttackRelease(note, duration, time, velocity);
	};

	Player.prototype.releaseAll = function(){
		//release all
		this._currentInstrument.releaseAll();
	};

	return Player;
});