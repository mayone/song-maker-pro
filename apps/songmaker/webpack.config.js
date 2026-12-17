const path = require('path');
const webpack = require('webpack');




/*
 * SplitChunksPlugin is enabled by default and replaced
 * deprecated CommonsChunkPlugin. It automatically identifies modules which
 * should be splitted of chunk by heuristics using module duplication count and
 * module category (i. e. node_modules). And splits the chunks…
 *
 * It is safe to remove "splitChunks" from the generated configuration
 * and was added as an educational example.
 *
 * https://webpack.js.org/plugins/split-chunks-plugin/
 *
 */

const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyPlugin = require("copy-webpack-plugin");

// The browser sends this server the cookies of every app on localhost, because
// cookies do not depend on the port. Do not forward them to the live site.
const removeCookies = (proxyReq) => proxyReq.removeHeader('cookie')


module.exports = {
    // mode: 'development',
    context: __dirname,
    entry: './src/Main',

    output: {
        path: path.resolve(__dirname, 'dist'),
        filename: 'build/[name].js',
        publicPath: '/songmaker/',
        clean: true,
        // library: "songmaker"
    },

    devServer: {
        host: 'localhost',
        port: 9000,
        // Every file the app requests is emitted by the compilation
        static: false,
        headers: { "Access-Control-Allow-Origin": "*" },
        hot: true,
        // Show only compile errors. The warning and runtime error overlays cover
        // the app and take keyboard focus, for example when the browser denies
        // Web MIDI access and the MIDI keyboard promise rejects.
        client: {
            overlay: { warnings: false, runtimeErrors: false }
        },
        // /songmaker/song/<id> and /songmaker/embed/<id> are app pages
        historyApiFallback: { index: '/songmaker/index.html' },
        setupMiddlewares: (middlewares) => {
            middlewares.unshift({
                name: 'app-root',
                middleware: (req, res, next) => {
                    const { pathname, search } = new URL(req.url, 'http://localhost')
                    if (pathname !== '/') return next()
                    res.writeHead(302, { Location: `/songmaker/${search}` })
                    res.end()
                }
            })
            return middlewares
        },
        // Save and load songs with the live Song Maker. Its save and data
        // endpoints send no CORS headers, and its MIDI bucket allows only its
        // own origin, so the browser must reach them through this server.
        // A context matches every path that starts with it. The contexts in
        // front of an id end with "/". Otherwise a path such as
        // /song-maker-midifiles-prodx/x.html goes to another bucket, which
        // anyone can create, and its HTML runs on this origin.
        proxy: [
            {
                context: ['/Song-Maker/save', '/Song-Maker/data/'],
                target: 'https://musiclab.chromeexperiments.com',
                changeOrigin: true,
                on: { proxyReq: removeCookies }
            },
            {
                context: ['/song-maker-midifiles-prod/'],
                target: 'https://storage.googleapis.com',
                changeOrigin: true,
                on: { proxyReq: removeCookies }
            }
        ]
    },

    resolve: {
        alias: {
            style: path.resolve(__dirname, 'style'),
            images: path.resolve(__dirname, 'images')
        },
        modules: ['src', 'node_modules'],
    },

    plugins: [
        new webpack.ProgressPlugin(),
        new HtmlWebpackPlugin({
            // Sets the base URL and loads the fonts, the title and the icon
            template: 'index.html'
        }),
        new CopyPlugin({
            patterns: [
                { from: "audio", to: "audio" },
                { from: "images", to: "images" },
            ],
        }),
    ],

    module: {
        rules: [
            {
                test: /\.s[ac]ss$/,

                use: [{
                    // creates style nodes from JS strings
                    loader: "style-loader"
                }, {
                    // translates CSS into CommonJS
                    loader: "css-loader",

                    options: {
                        modules: {
                            // Interoperable CSS
                            mode: 'icss',
                            // src/data/Colors.js reads the :export values from the default export
                            namedExport: false,
                            exportLocalsConvention: 'as-is'
                        },
                        sourceMap: true
                    }
                }, {
                    // compiles Sass to CSS
                    loader: "sass-loader",

                    options: {
                        sourceMap: true
                    }
                }]
            }, {
                test: /\.(svg|png)$/,
                type: 'asset/resource',
                generator: {
                    filename: '[path][name][ext]'
                }
            }, {
                test: /\.html$/,
                // Only the modal templates. HtmlWebpackPlugin reads index.html
                // with its own loader, which keeps the URLs in it as they are.
                include: path.resolve(__dirname, 'src'),
                loader: 'html-loader'
            }]
    },

    optimization: {
        splitChunks: {
            cacheGroups: {
                vendors: {
                    priority: -10,
                    test: /[\\/]node_modules[\\/]/
                }
            },

            chunks: 'async',
            minChunks: 1,
            minSize: 30000,
            name: false
        }
    }
}
