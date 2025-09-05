import * as React from 'react';
const mathjax = require('mathjax-full/js/mathjax.js').mathjax;
const TeX = require('mathjax-full/js/input/tex.js').TeX;
const SVG = require('mathjax-full/js/output/svg.js').SVG;
const liteAdaptor = require('mathjax-full/js/adaptors/liteAdaptor.js').liteAdaptor;
const RegisterHTMLHandler = require('mathjax-full/js/handlers/html.js').RegisterHTMLHandler;
const AllPackages = require('mathjax-full/js/input/tex/AllPackages.js').AllPackages;
import AceEditor from 'react-ace';

import 'ace-builds/src-noconflict/mode-latex';
import 'ace-builds/src-noconflict/theme-textmate';
import 'ace-builds/src-noconflict/ext-searchbox';
import langTools from 'ace-builds/src-noconflict/ext-language_tools';
import '../styles/ui.css';

import symbols from '../../symbols.json';
import {Range} from 'ace-builds';

declare function require(path: string): any;

const App = ({}) => {
    const [isEditing, setIsEditing] = React.useState(false);
    const [mathjaxReady, setMathjaxReady] = React.useState(false);
    const convertRef = React.useRef<((input: string, fontSizePx?: number) => string) | null>(null);

    React.useEffect(() => {
        // https://github.com/mathjax/MathJax-demos-node/blob/master/direct/tex2svg
        const adaptor = liteAdaptor();
        RegisterHTMLHandler(adaptor);
        const tex = new TeX({packages: AllPackages});

        const cv = (input: string, _fontSizePx: number = 16) => {
            const svgOptions = new SVG({
                fontCache: 'none',
            });
            const html = mathjax.document('', {InputJax: tex, OutputJax: svgOptions});
            const node = html.convert(input, {});
            const result = adaptor.innerHTML(node);
            return result;
        };

        convertRef.current = cv;
        setMathjaxReady(true);
        onmessage = event => {
            const msg = event.data.pluginMessage;
            switch (msg.type) {
                case 'source':
                    setCode(msg.value || '');
                    const receivedFontSize = msg.fontSizePx || 16;
                    setFontSize(receivedFontSize);

                    setIsCustomSize(!standardSizes.includes(receivedFontSize));

                    if (msg.value) {
                        setIsEditing(true);
                    }
            }
        };
    }, []);

    const [code, setCode] = React.useState('');
    const [preview, setPreview] = React.useState('');
    const [fontSize, setFontSize] = React.useState(16);
    const [isCustomSize, setIsCustomSize] = React.useState(false);

    const standardSizes = [10, 12, 16, 20, 24, 28, 32, 36, 40, 48, 64, 96, 128];

    const onChange = React.useCallback(
        (value: string) => {
            setCode(value);
            if (convertRef.current && mathjaxReady) {
                setPreview(convertRef.current(value, fontSize));
            }
        },
        [fontSize, mathjaxReady]
    );

    const onFontSizeChange = React.useCallback(
        (newFontSize: number) => {
            setFontSize(newFontSize);
            if (code && convertRef.current && mathjaxReady) {
                setPreview(convertRef.current(code, newFontSize));
            }
        },
        [code, mathjaxReady]
    );

    const onSizeSelectChange = React.useCallback(
        (value: string) => {
            if (value === 'custom') {
                setIsCustomSize(true);
            } else {
                const size = parseFloat(value);
                onFontSizeChange(size);
            }
        },
        [onFontSizeChange]
    );

    const onCreate = React.useCallback(() => {
        if (convertRef.current && mathjaxReady) {
            const node = convertRef.current(code, fontSize);
            parent.postMessage(
                {
                    pluginMessage: {
                        type: 'create-latex-svg',
                        svg: node,
                        source: code,
                        fontSizePx: fontSize,
                        isEditing: isEditing,
                    },
                },
                '*'
            );
        }
    }, [code, fontSize, isEditing, mathjaxReady]);

    const onCancel = React.useCallback(() => {
        parent.postMessage({pluginMessage: {type: 'cancel'}}, '*');
    }, []);

    const onLoad = React.useCallback(() => {
        langTools.setCompleters([
            {
                // @ts-ignore
                getCompletions: (e, session, pos, prefix, cb) => {
                    if (prefix.length === 0) {
                        cb(null, []);
                        return;
                    }
                    const preceding = session.getTextRange(new Range(pos.row, pos.column - 2, pos.row, pos.column - 1));
                    const filtered = symbols
                        .filter((symbol: string) => symbol.includes(prefix))
                        .map((symbol: string) => ({
                            caption: symbol,
                            value: preceding === '\\' ? symbol.substring(1) : symbol,
                            meta: 'LaTeX',
                        }));
                    cb(null, filtered);
                },
                activated: true,
            },
        ]);
    }, []);

    return (
        <div>
            <div style={{marginBottom: '10px'}}>
                <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                    <label style={{fontSize: '12px', color: '#666'}}>Size:</label>
                    {!isCustomSize ? (
                        <select
                            value={fontSize.toString()}
                            onChange={e => onSizeSelectChange(e.target.value)}
                            style={{
                                width: '120px',
                                padding: '4px 8px',
                                fontSize: '14px',
                                border: '1px solid #ccc',
                                borderRadius: '3px',
                                backgroundColor: 'white',
                            }}
                        >
                            {standardSizes.map(size => (
                                <option key={size} value={size.toString()}>
                                    {size}
                                </option>
                            ))}
                            <option value="custom">カスタム...</option>
                        </select>
                    ) : (
                        <div style={{display: 'flex', alignItems: 'center', gap: '5px'}}>
                            <input
                                type="number"
                                value={fontSize}
                                onChange={e => onFontSizeChange(parseFloat(e.target.value) || 16)}
                                onBlur={e => {
                                    const rawValue = Math.max(1, parseFloat(e.target.value) || 16);
                                    const value = Math.round(rawValue * 100) / 100; // Round to the nearest 0.01
                                    onFontSizeChange(value);
                                    setIsCustomSize(!standardSizes.includes(value));
                                }}
                                min="1"
                                step="0.5"
                                style={{
                                    width: '120px',
                                    padding: '4px 8px',
                                    fontSize: '14px',
                                    border: '1px solid #ccc',
                                    borderRadius: '3px',
                                    backgroundColor: 'white',
                                }}
                            />
                            <button
                                onClick={() => setIsCustomSize(false)}
                                style={{
                                    padding: '2px 6px',
                                    fontSize: '12px',
                                    border: '1px solid #ccc',
                                    borderRadius: '2px',
                                    backgroundColor: 'white',
                                    cursor: 'pointer',
                                }}
                            >
                                Preset
                            </button>
                        </div>
                    )}
                    <span style={{fontSize: '11px', color: '#666'}}>px</span>
                </div>
            </div>
            <AceEditor
                mode="latex"
                theme="textmate"
                onChange={onChange}
                value={code}
                width="100%"
                height="65px"
                showGutter={false}
                focus={true}
                wrapEnabled={true}
                onLoad={onLoad}
                enableBasicAutocompletion={false}
                enableLiveAutocompletion={true}
                placeholder="Type your math-mode LaTeX here..."
            />
            <div
                style={{
                    height: '75px',
                    width: '100%',
                    border: '1px solid gray',
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    overflow: 'auto',
                }}
                dangerouslySetInnerHTML={{__html: preview}}
            />
            <div style={{paddingTop: '10px'}}>
                <button className="primary" onClick={onCreate}>
                    {isEditing ? 'Update' : 'Create'}
                </button>
                <button onClick={onCancel}>Cancel</button>
            </div>
        </div>
    );
};

export default App;
