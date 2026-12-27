import sharp from 'sharp';
const [,, out, cols, w, ...f] = process.argv;
const W=+w, C=+cols; const im = await Promise.all(f.map(x=>sharp(x).resize({width:W}).toBuffer({resolveWithObject:true})));
const H=Math.max(...im.map(i=>i.info.height)); const R=Math.ceil(f.length/C);
await sharp({create:{width:W*C,height:H*R,channels:3,background:'#333'}}).composite(im.map((i,k)=>({input:i.data,left:(k%C)*W,top:Math.floor(k/C)*H}))).png().toFile(out);
