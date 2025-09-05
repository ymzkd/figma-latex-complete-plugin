figma.showUI(__html__, {width: 400, height: 250});

const findFills = (node: any): any => {
    if (!node) return null;

    const queue = [node];
    while (queue.length > 0) {
        const current = queue.shift();

        if (current && 'fills' in current && current.fills && current.fills.length > 0) {
            return JSON.parse(JSON.stringify(current.fills));
        }

        if (current && current.children) {
            queue.push(...current.children);
        }
    }

    return null;
};

const applyFills = (node: any, savedFills: any): number => {
    if (!node || !savedFills) return 0;

    let appliedCount = 0;
    const queue = [node];

    while (queue.length > 0) {
        const current = queue.shift();

        if (current && 'fills' in current) {
            current.fills = savedFills;
            appliedCount++;
        }

        if (current && current.children) {
            queue.push(...current.children);
        }
    }

    return appliedCount;
};

const postSourceCode = () => {
    const selection = figma.currentPage.selection;
    if (selection.length !== 0) {
        const source = selection[0].getPluginData('source');
        const savedFontSizePx = selection[0].getPluginData('fontSizePx') || '16';
        const originalWidth = selection[0].getPluginData('originalWidth');

        let estimatedFontSizePx = parseFloat(savedFontSizePx);
        let isResized = false;

        if (originalWidth) {
            const currentWidth = selection[0].width;
            const scaleFactor = currentWidth / parseFloat(originalWidth);

            if (Math.abs(scaleFactor - 1) > 0.01) {
                estimatedFontSizePx = parseFloat(savedFontSizePx) * scaleFactor;
                estimatedFontSizePx = Math.round(estimatedFontSizePx * 100) / 100;
                isResized = true;
            }
        }

        figma.ui.postMessage({
            type: 'source',
            value: source,
            fontSizePx: estimatedFontSizePx,
            originalFontSizePx: parseFloat(savedFontSizePx),
            isResized: isResized,
        });
    }
};
postSourceCode();

figma.ui.onmessage = msg => {
    if (msg.type === 'create-latex-svg') {
        const node = figma.createNodeFromSvg(msg.svg);
        if (node.children.length !== 0) {
            const svg = <GroupNode>node.children[0];
            const selection = figma.currentPage.selection;
            (svg as any).setRelaunchData({edit: ''});

            const isEditing = selection.length !== 0 && selection[0].getPluginData('source') != '';

            const baseFontSize = 12.8;
            const scale = msg.fontSizePx / baseFontSize;
            const targetWidth = svg.width * scale;
            const targetHeight = svg.height * scale;

            svg.resize(targetWidth, targetHeight);

            if (isEditing) {
                const groupNode = <GroupNode>selection[0];
                const savedFills = findFills(groupNode);

                groupNode.setPluginData('source', msg.source);
                groupNode.setPluginData('fontSizePx', msg.fontSizePx.toString());
                groupNode.setPluginData('originalWidth', targetWidth.toString());
                groupNode.name = msg.source;
                svg.x = groupNode.x;
                svg.y = groupNode.y;
                groupNode.appendChild(svg.children[0]);
                groupNode.children[0].remove();

                if (savedFills) {
                    applyFills(groupNode.children[0], savedFills);
                }

                figma.currentPage.selection = [groupNode];
            } else {
                svg.setPluginData('source', msg.source);
                svg.setPluginData('fontSizePx', msg.fontSizePx.toString());
                svg.setPluginData('originalWidth', targetWidth.toString());
                svg.name = msg.source;
                const {x, y} = figma.viewport.center;
                svg.x = x;
                svg.y = y;
                figma.currentPage.appendChild(svg);
                figma.currentPage.selection = [svg];
            }
        }
        node.remove();
    }

    figma.closePlugin();
};
