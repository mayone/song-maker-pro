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

require(["domready", "roll/Roll", "sound/Player", "interface/Interface", "tone",
        "../midi/preludeInC.json", "startaudiocontext", "../style/main.scss", "interface/Orientation", "interface/Overlay", "Touchstart"],
    function (domReady, Roll, Player, Interface, Tone, preludeInC,
              StartAudioContext, mainStyle, Orientation, Overlay) {

        const Transport = Tone.Transport

        domReady(function () {

            //the interface
            var player = new Player();

            var roll = new Roll(document.body);

            var interface = new Interface(document.body);

            var overlay = new Overlay(document.body, roll, interface);

            //set the first score
            roll.setScore(preludeInC);

            /**
             * EVENTS
             */
            interface.onInstrument(function (inst) {
                player.setInstrument(inst);
            });
            interface.onPlay(function (playing) {
                if (playing) {
                    roll.start();
                } else {
                    roll.stop();
                    player.releaseAll();
                }
            });
            interface.onScore(function (json) {
                roll.setScore(json);
            });

            var wasPlaying = false;
            interface.onRecord(function (recording) {
                if (recording) {
                    wasPlaying = Transport.state === "started";
                    roll.stop();
                } else {
                    if (wasPlaying) {
                        wasPlaying = false;
                        roll.start();
                    }
                }
            });
            interface.onBuffer(function (buffer, duration, onset) {
                player.setBuffer(buffer, duration, onset);
            });


            roll.onnote = function (note, duration, time, velocity) {
                player.triggerAttackRelease(note, duration, time, velocity);
            };
            roll.onstop = function () {
                player.releaseAll();
            };

            var orientation = new Orientation(function () {
                //called when stopped
                Transport.stop();
                roll.stop();
                interface.stop();
            });

            window.parent.postMessage("loaded", "*");

            //send the ready message to the parent
            var isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
            var isAndroid = /Android/.test(navigator.userAgent) && !window.MSStream;

            //full screen button on iOS
            if (isIOS || isAndroid) {
                // Tone.js fix audio context state on touch devices
                window.addEventListener('touchstart', function() {
                    if (Tone.context.state !== 'running') {
                        Tone.context.resume();
                    }
                }, false);
            } else {
                document.documentElement.addEventListener('click', function() {
					if (Tone.context.state !== 'running') {
						Tone.context.resume();
					}
			    }, false);
            }

            window.parent.postMessage("ready", "*");
        });
    });
