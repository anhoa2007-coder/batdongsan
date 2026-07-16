const puppeteer = require('puppeteer');
const path = require('path');

(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();
    const svgPath = 'file:///' + path.resolve('logo.svg').replace(/\\/g, '/');
    await page.goto(svgPath);

    const bbox = await page.evaluate(() => {
        const svg = document.querySelector('svg');
        // Let's wrap all children in a group to get overall bbox
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        while (svg.firstChild) {
            g.appendChild(svg.firstChild);
        }
        svg.appendChild(g);
        const bbox = g.getBBox();
        return { x: bbox.x, y: bbox.y, width: bbox.width, height: bbox.height };
    });

    console.log(JSON.stringify(bbox));
    await browser.close();
})();
