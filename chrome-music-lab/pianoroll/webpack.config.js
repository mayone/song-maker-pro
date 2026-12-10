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

var webpack = require("webpack");
var path = require("path");

var PROD = JSON.parse(process.env.PROD_ENV || '0');

module.exports = {
	"context": __dirname,
	entry: {
		"PianoRoll": "./app/Main",
	},
	output: {
		filename: "./build/[name].js",
		chunkFilename: "./build/[id].js",
		sourceMapFilename: "[file].map",
	},
	devServer: {
		static: {
			directory: path.join(__dirname, '/'),
			// Skip node_modules and dist: a watcher for each installed file makes the
			// server take tens of seconds to stop and crashes it under a low watcher
			// limit, and a build into dist/ would reload the page
			watch: {
				ignored: (filePath) => /^(node_modules|dist)([\\/]|$)/.test(path.relative(__dirname, filePath)),
			},
		},
		// index.html loads ./dist/build/PianoRoll.js, so serve the in-memory bundle
		// there instead of the files that an earlier build left in dist/
		devMiddleware: {
			publicPath: "/dist/",
		},
		compress: true,
		port: 9000,
	},
	resolve: {
		// root: __dirname,
		alias: {
			midi: path.resolve(__dirname, 'midi/'),
			style: path.resolve(__dirname, 'style/')
		},
		modules: ["node_modules", "style", "app", "third_party", "third_party/Tone.js/"],
	},
	optimization: {
		minimize: false
	},
	// plugins: PROD ? [
	// 	new webpack.LoaderOptionsPlugin({ minimize: true })
	// ] : [],
	module: {
		rules: [
			{
				test: /\.s[ac]ss$/i,
				use: [
					// Creates `style` nodes from JS strings
					"style-loader",
					// Translates CSS into CommonJS
					"css-loader",
					// Compiles Sass to CSS
					"sass-loader",
				],
			}
		]
	}
	// devtool: "#eval"
};