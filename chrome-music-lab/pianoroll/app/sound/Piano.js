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

define(["tone", "interface/Loader", "fileplayer/Player"],
function (Tone, Loader, MultiPlayer) {
    const Buffer = Tone.Buffer;
    const Transport = Tone.Transport;

	var Piano = function(){
		this._allLoaded = false;
		this._loader = null;
	};

	Piano.prototype.triggerAttackRelease = (note, duration, time, vel) => {
		if (this._allLoaded){
            try {
                this._piano.triggerAttackRelease(note, duration, time, vel);
            } catch (e) {
                // Fixes bug 219984019
                // Suppress console error "buffer is either not set or not loaded"
            }
		}
	};

	Piano.prototype.releaseAll = () => {
        if (this._allLoaded) {
            this._piano.releaseAll();
        }
	};

	Piano.prototype.load = () => {
        const urls = {
            C1: 'C1.mp3',
            G1: 'G1.mp3',
            D2: 'D2.mp3',
            A2: 'A2.mp3',
            E3: 'E3.mp3',
            B3: 'B3.mp3',
            Gb4: 'Gb4.mp3',
            Db5: 'Db5.mp3',
            Ab5: 'Ab5.mp3',
            Eb6: 'Eb6.mp3',
            Bb6: 'Bb6.mp3',
            F7: 'F7.mp3',
        }
        this._piano = new Tone.Sampler({
            urls: urls,
            baseUrl: "https://gweb-musiclab-site.appspot.com/static/sound/piano/",
            onload: () => {
                this._allLoaded = true;
                this._loader.resolve();
                if (this._transportWasStarted){
                    Transport.start();
                    this._transportWasStarted = false;
                }
            }
        },
        ).toDestination();
	};

	return Piano;

});