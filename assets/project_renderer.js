// Read master directly so weekly updates do not depend on a Pages rebuild.
function readTotals(url) {
    return fetch(url, {cache: 'no-store'}).then(function(response) {
        if (!response.ok) throw new Error('Snapshot unavailable');
        return response.json();
    });
}

var weeklyTotals = readTotals('https://raw.githubusercontent.com/mengtingchen/mengtingchen.github.io/master/assets/modelscope-downloads.json')
    .catch(function() { return readTotals('./assets/modelscope-downloads.json'); })
    .catch(function() { return null; });

// Public repository download counts; failures leave the original link usable.
function add_download_count(link, url) {
    var parsed = new URL(url);
    var parts = parsed.pathname.split('/').filter(Boolean);
    var endpoint;
    var isHuggingFace = parsed.hostname === 'huggingface.co';
    var isModelScope = /^(www\.)?modelscope\.cn$/.test(parsed.hostname);
    if (isHuggingFace) {
        if (parts[0] === 'papers' || parts[0] === 'spaces' || parts[0] === 'collections') return;
        var type = parts[0] === 'datasets' ? parts.shift() : 'models';
        if (parts.length !== 2) return;
        endpoint = 'https://huggingface.co/api/' + type + '/' + parts.join('/') + '?expand[]=downloadsAllTime';
    } else if (isModelScope) {
        if (!/^(models|datasets)$/.test(parts[0]) || parts.length !== 3) return;
        endpoint = 'https://modelscope.cn/api/v1/' + parts.join('/');
    } else {
        return;
    }

    var count = document.createElement('span');
    count.className = 'download-count';
    count.hidden = true;
    var period = isHuggingFace ? 'Total downloads on Hugging Face' : 'Total downloads on ModelScope';
    count.title = period;
    link.appendChild(count);
    var key = 'repository-downloads:' + endpoint;
    var lastShown = 0;
    function show(value, checkedAt) {
        var timestamp = new Date(checkedAt).getTime();
        if (!Number.isFinite(timestamp) || timestamp < lastShown) return;
        lastShown = timestamp;
        count.title = period + " · Last checked " + new Date(checkedAt).toLocaleString();
        count.hidden = value < 10;
        count.innerHTML = '<span class="download-count-label"><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg> Downloads</span><span class="download-count-value">' + value.toLocaleString('en-US') + '</span>';
        count.setAttribute('aria-label', period + ': ' + value);
    }
    if (isModelScope) {
        weeklyTotals.then(function(snapshot) {
            if (!snapshot || !snapshot.totals) return;
            var value = snapshot.totals[endpoint];
            if (Number.isSafeInteger(value) && value >= 0) show(value, snapshot.updated);
        });
    }
    var cached;
    try {
        cached = JSON.parse(localStorage.getItem(key));
        if (cached && typeof cached.value === 'number' && Number.isFinite(cached.value) && cached.value >= 0) {
            show(cached.value, cached.time);
        }
    } catch (e) { /* Storage may be unavailable. */ }
    var controller = new AbortController();
    var timeout = setTimeout(function() { controller.abort(); }, 8000);
    fetch(endpoint, {signal: controller.signal, cache: 'no-store'}).then(function(response) {
        if (!response.ok) throw new Error('Download statistics unavailable');
        return response.json();
    }).then(function(data) {
        var value = isHuggingFace ? data.downloadsAllTime : data.Data && data.Data.Downloads;
        if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return;
        show(value, Date.now());
        try {
            localStorage.setItem(key, JSON.stringify({value: value, time: Date.now()}));
        } catch (e) { /* Rendering does not depend on storage. */ }
    }).catch(function() { /* Keep a cached count or the plain repository link. */ })
      .finally(function() { clearTimeout(timeout); });
}

// Functions.

function render_project(project_name,
    figure_path,
    title_name,
    author_list,
    material_list,
    award_name = null) {
    if (document.getElementsByName(project_name).length === 0) {
        return;
    }

    var media;
    if (/\.(mp4|webm)$/i.test(figure_path)) {
        media = document.createElement('video');
        media.src = figure_path;
        media.autoplay = true;
        media.loop = true;
        media.muted = true;
        media.playsInline = true;
        media.setAttribute('playsinline', '');
        media.setAttribute('preload', 'metadata');
    } else {
        media = document.createElement('img');
        media.src = figure_path;
        media.loading = 'lazy';
        media.decoding = 'async';
    }
    media.setAttribute('style',
        'width: 100%; max-height: 120px; object-fit: cover;');

    var title = document.createElement('div');
    title.setAttribute('class', 'title');
    title.innerHTML = title_name;

    var author = document.createElement('div');
    author.setAttribute('class', 'author');
    author.innerHTML = '';
    for (var idx = 0; idx < author_list.length; idx++) {
        if (idx < author_list.length - 1 &&
            (author_list[idx + 1] == 'equal' ||
                author_list[idx + 1] == 'corresponding' ||
                author_list[idx + 1] == 'project_lead')) {
            author.innerHTML += (
                '<span name="' +
                author_list[idx] +
                '" title="' +
                author_list[idx + 1] +
                '"></span>');
            idx++
        } else {
            author.innerHTML += (
                '<span name="' +
                author_list[idx] +
                '" title="' +
                '"></span>');
        }
        if (idx < author_list.length - 1) {
            author.innerHTML += ', ';
        }
    }

    var material = document.createElement('div');
    material.setAttribute('class', 'material');
    material_list.innerHTML = '';
    for (var idx = 0; idx < material_list.length; idx++) {
        var label = material_list[idx][0];
        var url = material_list[idx][1];
        var badge = '';
        if (label === 'Code') {
            var m = url.match(/github\.com\/([^\/]+)\/([^\/\?#]+)/);
            if (m) {
                var repo = m[1] + '/' + m[2].replace(/\.git$/, '');
                badge = ' <img src="https://img.shields.io/github/stars/' +
                    repo +
                    '?style=social&cacheSeconds=86400" loading="lazy" decoding="async" style="vertical-align:middle;height:18px;margin-left:4px;" alt="GitHub stars">';
            }
        }
        material.innerHTML += (
            '<a href="' + url + '" target="_blank">' + label + badge + '</a>');
        if (idx < material_list.length - 1) {
            material.innerHTML += ' / ';
        }
    }

    material.querySelectorAll('a').forEach(function(link) {
        add_download_count(link, link.href);
    });

    if (award_name) {
        var award = document.createElement('div');
        award.setAttribute('class', 'award');
        award.innerHTML = award_name;
    }

    var row = document.getElementsByName(project_name)[0];
    var cell = row.insertCell(0);
    cell.setAttribute('width', '25%');
    cell.appendChild(media);
    cell = row.insertCell(1);
    cell.appendChild(title);
    cell.appendChild(author);
    cell.appendChild(material);
    if (award_name) {
        cell.appendChild(award);
    }
};

function render_author(author_name, link = null, alias = null) {
    var list = document.getElementsByName(author_name);
    for (var idx = 0; idx < list.length; idx++) {
        var contribution = list[idx].title;
        var tailing = '';
        if (contribution === 'equal') {
            tailing = '*';
        } else if (contribution === 'corresponding') {
            tailing = '<sup title="Corresponding author">&#9993;</sup>';
        } else if (contribution === 'project_lead') {
            tailing = '<sup>&dagger;</sup>';
        }

        var context = '';
        if (alias) {
            context = alias + tailing;
        } else {
            context = author_name + tailing;
        }

        if (link) {
            list[idx].innerHTML = (
                '<a href="' +
                link +
                '" target="_blank">' +
                '<span style="white-space:nowrap">' + context + '</span>' +
                '</a>');
        } else {
            list[idx].innerHTML = context;
        }

        if (author_name === 'Mengting Chen') {
            list[idx].setAttribute('class', 'me');
        }
    }
};










// Template.

render_project(
    project_name = 'template',
    figure_path = './assets/projects/',
    title_name = '',
    author_list = [
        '',
    ],
    material_list = [
        ['Paper', ''],
        ['Project', ''],
        ['Code', ''],
        ['Demo', ''],
    ],
    award_name = null,
);










// Projects.
render_project(
    project_name = 'WearAct',
    figure_path = './assets/projects/WearAct.mp4',
    title_name = 'WearAct: Streaming, High-Quality and Interactive Video Virtual Try-On',
    author_list = [
        'Mengting Chen',
        'project_lead',
        'Zuan Gao',
        'Taihang Hu',
        'Yefeng Shen',
        'Xingjian Wang',
        'Zhao Wang',
        'Zhengtao Wu',
        'Hao Yan',
        'Ge Wu',
        'Hao Sun',
        'Tao Liu',
        'Yaqi Cai',
        'Wei Li',
        'Bo Zheng',
    ],
    material_list = [
        ['Paper', 'https://huggingface.co/papers/2612.13700'],
        ['Code', 'https://github.com/TaobaoTmall-AlgorithmProducts/WearAct'],
        ['HuggingFace（Weights）', 'https://huggingface.co/TaobaoTmall-AlgorithmProducts/WearAct-480p'],
        ['ModelScope（Weights）', 'https://modelscope.cn/models/TaoTianGroup/WearAct-480p'],
        ['HuggingFace（Bench）', 'https://huggingface.co/datasets/TaobaoTmall-AlgorithmProducts/WearAct-Bench'],
        ['ModelScope（Bench）', 'https://modelscope.cn/datasets/TaoTianGroup/WearAct-Bench'],
    ],
    award_name = null,
);

render_project(
    project_name = 'CheckDistill',
    figure_path = './assets/projects/CheckDistill.png',
    title_name = 'CheckDistill: Adaptive Checklist Distillation for Efficient Distributional Reward Modeling in Image Editing',
    author_list = [
        'Yaqi Cai',
        'Zuan Gao',
        'Mengting Chen',
        'project_lead',
        'Wei Li',
        'Bo Zheng',
    ],
    material_list = [
        ['ICLR 2027', 'https://arxiv.org/abs/2610.26740v1'],
        ['Project', 'https://faltingsa.github.io/CheckDistill.github.io/'],
    ],
    award_name = null,
);

render_project(
    project_name = 'CommerceGen-Studio',
    figure_path = './assets/projects/CommerceGen-Studio.png',
    title_name = 'CommerceGen-Studio: An End-to-End Framework for Commercial-Grade Main-Image Generation',
    author_list = [
        'Xiaoli Xu',
        'Zhengtao Wu',
        'Zhengze Xu',
        'Tao Liu',
        'Yongchao Du',
        'Zuan Gao',
        'Xingjian Wang',
        'Hao Yan',
        'Mengting Chen',
        'project_lead',
        'Wei Li',
        'Bo Zheng',
    ],
    material_list = [
        ['Report', 'https://arxiv.org/abs/2610.20603'],
        ['HuggingFace', 'https://huggingface.co/datasets/TaobaoTmall-AlgorithmProducts/CommerceGen-Bench'],
        ['ModelScope', 'https://modelscope.cn/datasets/TaoTianGroup/CommerceGen-Bench'],
    ],
    award_name = null,
);

render_project(
    project_name = 'Representation-Guidance',
    figure_path = './assets/projects/Representation-Guidance.png',
    title_name = 'Learning Representations to Guide Pixel Diffusion Transformers',
    author_list = [
        'Zihao Pan',
        'Mengting Chen',
        'project_lead',
        'Cheng Shi',
        'Taihang Hu',
        'Zhengrong Yue',
        'Zikang Wang',
        'Yuan Wang',
        'Wei Li',
        'Sibei Yang',
    ],
    material_list = [
        ['arXiv', 'https://arxiv.org/abs/2610.12978'],
        ['Project', 'https://pan-zihao.github.io/Representation-Guidance/'],
        ['Code', 'https://github.com/Pan-Zihao/Representation-Guidance'],
    ],
    award_name = null,
);

render_project(
    project_name = 'Swift-Image',
    figure_path = './assets/projects/Swift-Image.png',
    title_name = 'Swift-Image: Exploring the Performance Frontier of Compact Unified Image Generation Models',
    author_list = [
        'Taihang Hu',
        'Zhao Wang',
        'Zuan Gao',
        'Tao Liu',
        'Hao Yan',
        'Zhengze Xu',
        'Yuhang Yu',
        'Yongchao Du',
        'Xingjian Wang',
        'Jun Zheng',
        'Qinye Zhou',
        'Zhengrui Chen',
        'Chao Lin',
        'Yefeng Shen',
        'Zhengtao Wu',
        'Ge Wu',
        'Xiaoli Xu',
        'Denghui Yang',
        'Huayu Zhang',
        'Mingzhou Zhang',
        'Mengting Chen',
        'corresponding',
    ],
    material_list = [
        ['Report', 'https://arxiv.org/abs/2608.20334v1'],
    ],
    award_name = null,
);

render_project(
    project_name = 'CapabilityData',
    figure_path = './assets/projects/CapabilityData.png',
    title_name = 'From Corpora to Co-Evolving Capabilities: Capability-Centric Data Design for Generalist Image Generation',
    author_list = [
        'Xingjian Wang',
        'Zhao Wang',
        'Taihang Hu',
        'Jun Zheng',
        'Qing Jin',
        'Qinye Zhou',
        'Zhengtao Wu',
        'Yongchao Du',
        'Zuan Gao',
        'Chao Lin',
        'Yefeng Shen',
        'Xiaoli Xu',
        'Zhengze Xu',
        'Hao Yan',
        'Yuhang Yu',
        'Mingzhou Zhang',
        'Mengting Chen',
        'corresponding',
    ],
    material_list = [
        ['Report', 'https://arxiv.org/abs/2608.18076v1'],
    ],
    award_name = null,
);

render_project(
    project_name = 'CPI-Bench',
    figure_path = './assets/projects/CPI-Bench.png',
    title_name = 'CPI-Bench: A Comprehensive, Practical and Intelligent Benchmark for Real-World Image Editing',
    author_list = [
        'Qinye Zhou',
        'Jun Zheng',
        'Yongchao Du',
        'Yuan Wang',
        'Zhengrui Chen',
        'Zuan Gao',
        'Taihang Hu',
        'Chao Lin',
        'Yefeng Shen',
        'Xingjian Wang',
        'Zhao Wang',
        'Zhengtao Wu',
        'Xiaoli Xu',
        'Zhengze Xu',
        'Hao Yan',
        'Denghui Yang',
        'Yuhang Yu',
        'Huayu Zhang',
        'Mingzhou Zhang',
        'Mengting Chen',
        'corresponding',
    ],
    material_list = [
        ['Report', 'https://arxiv.org/abs/2608.14546v1'],
        ['HuggingFace', 'https://huggingface.co/datasets/TaobaoTmall-AlgorithmProducts/CPI-benchmark'],
        ['ModelScope', 'https://modelscope.cn/datasets/TaoTianGroup/CPI-benchmark'],
        ['Code', 'https://github.com/zqyzzz/CPI-benchmark'],
    ],
    award_name = null,
);

render_project(
    project_name = 'ExpertVerse',
    figure_path = './assets/projects/ExpertVerse.jpg',
    title_name = 'ExpertVerse: A General-Purpose Benchmark for Expert-Level Reasoning in Knowledge-Intensive Visual Synthesis',
    author_list = [
        'Yuan Wang',
        'Yongchao Du',
        'Mengting Chen',
        'project_lead',
        'Jinsong Lan',
        'Xuetao Feng',
        'Xiaoyong Zhu',
    ],
    material_list = [
        ['arXiv', 'https://arxiv.org/abs/2607.19341'],
        ['Project', 'https://wangyuan123ac.github.io/expertverse.github.io/'],
    ],
    award_name = null,
);

render_project(
    project_name = 'TryOnCrafter',
    figure_path = './assets/projects/TryOnCrafter.mp4',
    title_name = 'TryOnCrafter: Unleashing Camera Trajectories for Realistic Video Virtual Try-on via a Renderable 4D Try-on Proxy',
    author_list = [
        'Hao Sun',
        'Hao Yan',
        'Mengting Chen',
        'project_lead',
        'Quanjian Song',
        'Yu Li',
        'Juan Cao',
        'Jinsong Lan',
        'Xiaoyong Zhu',
        'Bo Zheng',
        'Sheng Tang',
    ],
    material_list = [
        ['ECCV 2026', 'https://arxiv.org/abs/2606.26092'],
        ['Project', 'https://sunhao242.github.io/TryOnCrafter_web.github.io/'],
    ],
    award_name = null,
);

render_project(
    project_name = 'Tstars-Tryon',
    figure_path = './assets/projects/Tstars-Tryon.jpg',
    title_name = 'Tstars-Tryon 1.0: Robust and Realistic Virtual Try-On for Diverse Fashion Items',
    author_list = [
        'Mengting Chen',
        'project_lead',
        'Zhengrui Chen',
        'Yongchao Du',
        'Zuan Gao',
        'Taihang Hu',
        'Jinsong Lan',
        'Chao Lin',
        'Yefeng Shen',
        'Xingjian Wang',
        'Zhao Wang',
        'Zhengtao Wu',
        'Xiaoli Xu',
        'Zhengze Xu',
        'Hao Yan',
        'Mingzhou Zhang',
        'Jun Zheng',
        'Qinye Zhou',
        'Xiaoyong Zhu',
        'Bo Zheng',
    ],
    material_list = [
        ['Report', 'https://arxiv.org/abs/2604.19748'],
        ['HuggingFace', 'https://huggingface.co/datasets/TaobaoTmall-AlgorithmProducts/Tstars-VTON'],
        ['ModelScope', 'https://modelscope.cn/datasets/TaoTianGroup/Tstars-VTON'],
        ['Media', 'https://mp.weixin.qq.com/s/9xsNpPF5bKI3L5V1cRvB_w'],
    ],
    award_name = null,
);

render_project(
    project_name = 'iTryOn',
    figure_path = './assets/projects/itryon.mp4',
    title_name = 'iTryOn: Mastering Interactive Video Virtual Try-On with Spatial-Semantic Guidance',
    author_list = [
        'Jun Zheng',
        'Zhengze Xu',
        'Mengting Chen',
        'project_lead',
        'Jing Wang',
        'Jinsong Lan',
        'Xiaoyong Zhu',
        'Kaifu Zhang',
        'Bo Zheng',
        'Xiaodan Liang',
    ],
    material_list = [
        ['ICML 2026', 'https://icml.cc/virtual/2026/poster/65275'],
    ],
    award_name = null,
);

render_project(
    project_name = 'PAE',
    figure_path = './assets/projects/PAE.jpg',
    title_name = 'What Matters for Diffusion-Friendly Latent Manifold? Prior-Aligned Autoencoders for Latent Diffusion',
    author_list = [
        'Zhengrong Yue',
        'Taihang Hu',
        'Mengting Chen',
        'project_lead',
        'Haiyu Zhang',
        'Zihao Pan',
        'Tao Liu',
        'Zikang Wang',
        'Jinsong Lan',
        'Xiaoyong Zhu',
        'Bo Zheng',
        'Yali Wang',
    ],
    material_list = [
        ['NeurIPS 2026', 'https://arxiv.org/abs/2605.07915'],
        ['Project', 'https://zhengrongyue.github.io/pae.github.io/'],
        ['HuggingFace', 'https://huggingface.co/yuezhengrong/PAE-collections'],
        ['ModelScope', 'https://www.modelscope.cn/models/ZhengrongYue/PAE-Collections'],
        ['Code', 'https://github.com/ZhengrongYue/PAE'],
    ],
    award_name = null,
);

render_project(
    project_name = 'FashionChameleon',
    figure_path = './assets/projects/FashionChameleon.mp4',
    title_name = 'FashionChameleon: Towards Real-Time and Interactive Human-Garment Video Customization',
    author_list = [
        'Quanjian Song',
        'Yefeng Shen',
        'Mengting Chen',
        'project_lead',
        'Hao Sun',
        'Jinsong Lan',
        'Xiaoyong Zhu',
        'Bo Zheng',
        'Liujuan Cao',
    ],
    material_list = [
        ['NeurIPS 2026', 'https://arxiv.org/abs/2605.15824'],
        ['Project', 'https://quanjiansong.github.io/projects/FashionChameleon/'],
        ['HuggingFace', 'https://huggingface.co/datasets/QuanjianSong/HGC-Bench'],
        ['Code', 'https://github.com/QuanjianSong/FashionChameleon'],
    ],
    award_name = null,
);

render_project(
    project_name = 'CTDM',
    figure_path = './assets/projects/CTDM.jpg',
    title_name = 'Continuous-Time Distribution Matching for Few-Step Diffusion Distillation',
    author_list = [
        'Tao Liu',
        'Hao Yan',
        'Mengting Chen',
        'project_lead',
        'Taihang Hu',
        'Zhengrong Yue',
        'Zihao Pan',
        'Jinsong Lan',
        'Xiaoyong Zhu',
        'Ming-Ming Cheng',
        'Bo Zheng',
        'Yaxing Wang',
    ],
    material_list = [
        ['NeurIPS 2026', 'https://arxiv.org/abs/2605.06376'],
        ['Project', 'https://byliutao.github.io/cdm_page/'],
        ['Code', 'https://github.com/byliutao/CDM'],
    ],
    award_name = null,
);

render_project(
    project_name = 'Beyond-Static-Scenes',
    figure_path = './assets/projects/Beyond-Static-Scenes.mp4',
    title_name = 'Beyond Static Scenes: Camera-controllable Background Generation for Human Motion',
    author_list = [
        'Mingshuai Yao',
        'Mengting Chen',
        'project_lead',
        'Qinye Zhou',
        'Yabo Zhang',
        'Ming Liu',
        'Xiaoming Li',
        'Shaohui Liu',
        'Chen Ju',
        'Shuai Xiao',
        'Qingwen Liu',
        'Jinsong Lan',
        'Wangmeng Zuo',
    ],
    material_list = [
        ['ICME 2026', 'https://arxiv.org/abs/2504.02004'],
        ['Project', 'https://yaomingshuai.github.io/Beyond-Static-Scenes.github.io/'],
    ],
    award_name = null,
);

render_project(
    project_name = 'ORION',
    figure_path = './assets/projects/ORION.jpg',
    title_name = 'ORION: Decoupling and Alignment for Unified Autoregressive Understanding and Generation',
    author_list = [
        'Taihang Hu',
        'Mengting Chen',
        'project_lead',
        'Jinsong Lan',
        'Xiaoyong Zhu',
        'Kaifu Zhang',
        'Ming-Ming Cheng',
        'Bo Zheng',
        'Yaxing Wang',
    ],
    material_list = [
        ['ICLR 2026', 'https://iclr.cc/virtual/2026/poster/10009679'],
    ],
    award_name = null,
);

render_project(
    project_name = 'Tunnel Try-on',
    figure_path = './assets/projects/tunnel-try-on.mp4',
    title_name = 'Tunnel Try-on: Excavating Spatial-temporal Tunnels for High-quality Virtual Try-on in Videos',
    author_list = [
        'Zhengze Xu',
        'Mengting Chen',
        'project_lead',
        'Zhao Wang',
        'Linyu Xing',
        'Zhonghua Zhai',
        'Nong Sang',
        'Jinsong Lan',
        'Shuai Xiao',
        'Changxin Gao',
    ],
    material_list = [
        ['ACM Multimedia 2024', 'https://arxiv.org/abs/2404.17571'],
        ['Project', 'https://mengtingchen.github.io/tunnel-try-on-page/'],
    ],
    award_name = null,
);

render_project(
    project_name = 'Wear-Any-Way',
    figure_path = './assets/projects/wear-any-way.mp4',
    title_name = 'Wear-Any-Way: Manipulable Virtual Try-on via Sparse Correspondence Alignment',
    author_list = [
        'Mengting Chen',
        'Xi Chen',
        'Zhonghua Zhai',
        'Chen Ju',
        'Xuewen Hong',
        'Jinsong Lan',
        'Shuai Xiao',
    ],
    material_list = [
        ['ECCV 2024', 'https://arxiv.org/abs/2403.12965'],
        ['Project', 'https://mengtingchen.github.io/wear-any-way-page/'],
        ['Media', 'https://mp.weixin.qq.com/s/MWFfUrj_-bitHxgeOtDIKQ'],
    ],
    award_name = null,
);

render_project(
    project_name = 'LivePhoto',
    figure_path = './assets/projects/livephoto.mp4',
    title_name = 'LivePhoto: Real Image Animation with Text-guided Motion Control',
    author_list = [
        'Xi Chen',
        'Zhiheng Liu',
        'Mengting Chen',
        'Yutong Feng',
        'Yu Liu',
        'Yujun Shen',
        'Hengshuang Zhao',
    ],
    material_list = [
        ['ECCV 2024', 'https://arxiv.org/pdf/2312.02928.pdf'],
        ['Project', 'https://xavierchen34.github.io/LivePhoto-Page/'],
        ['Demo', 'https://www.youtube.com/watch?v=M2vzrTYAsQI'],
        ['Code', 'https://github.com/XavierCHEN34/LivePhoto'],
    ],
    award_name = null,
);


render_project(
    project_name = 'DTN',
    figure_path = './assets/projects/DTN.jpg',
    title_name = 'Diversity transfer network for few-shot learning',
    author_list = [
        'Mengting Chen',
        'Yuxin Fang',
        'Xinggang Wang',
        'Heng Luo',
        'Yifeng Geng',
        'Xinyu Zhang',
        'Chang Huang',
        'Wenyu Liu',
        'Bo Wang',
    ],
    material_list = [
        ['AAAI 2020 (Oral)', 'https://ojs.aaai.org/index.php/AAAI/article/view/6628'],
        ['Code', 'https://github.com/Yuxin-CV/DTN'],
    ],
    award_name = null,
);

render_project(
    project_name = 'SRF',
    figure_path = './assets/projects/SRF.jpg',
    title_name = 'Structured random forest for label distribution learning',
    author_list = [
        'Mengting Chen',
        'Xinggang Wang',
        'Bin Feng',
        'Wenyu Liu',
    ],
    material_list = [
        ['Neurocomputing 2018', 'https://www.sciencedirect.com/science/article/abs/pii/S0925231218310622'],
    ],
    award_name = null,
);

render_project(
    project_name = 'MimicBrush',
    figure_path = './assets/projects/MimicBrush.mp4',
    title_name = 'Zero-shot Image Editing with Reference Imitation',
    author_list = [
        'Xi Chen',
        'Yutong Feng',
        'Mengting Chen',
        'Yiyang Wang',
        'Shilong Zhang',
        'Yu Liu',
        'Yujun Shen',
        'Hengshuang Zhao',
    ],
    material_list = [
        ['NeurIPS 2024', 'https://arxiv.org/abs/2406.07547'],
        ['Project', 'https://xavierchen34.github.io/MimicBrush-Page/'],
        ['Demo', 'https://huggingface.co/spaces/xichenhku/MimicBrush'],
        ['Code', 'https://github.com/ali-vilab/MimicBrush'],
    ],
    award_name = null,
);



// Authors.
render_author('Yaqi Cai');
render_author('Cheng Shi', 'https://chengshiest.github.io/');
render_author('Sibei Yang', 'https://sibeiyang.github.io/');
render_author('Wei Li');
render_author('Jun Zheng', 'https://scholar.google.com/citations?hl=en&user=sXKJBsUAAAAJ');
render_author('Jing Wang');
render_author('Xiaodan Liang');
render_author('Zhengrui Chen');
render_author('Yongchao Du');
render_author('Zuan Gao');
render_author('Chao Lin');
render_author('Yefeng Shen');

render_author('Xingjian Wang');
render_author('Xiaoli Xu');
render_author('Zhengtao Wu');
render_author('Hao Yan');
render_author('Qing Jin');
render_author('Denghui Yang');
render_author('Yuhang Yu');
render_author('Huayu Zhang');
render_author('Mingzhou Zhang');
render_author('Qinye Zhou');
render_author('Ge Wu');


render_author('Xiaoyong Zhu');
render_author('Kaifu Zhang');
render_author('Ming-Ming Cheng');
render_author('Bo Zheng');
render_author('Yaxing Wang');
render_author('Taihang Hu', 'https://scholar.google.com/citations?hl=en_US&user=JtjoOmEAAAAJ');
render_author('Mingshuai Yao');
render_author('Qingwen Liu');
render_author('Tao Liu');
render_author('Zhengrong Yue');
render_author('Zihao Pan');
render_author('Haiyu Zhang');
render_author('Zikang Wang');
render_author('Yali Wang');
render_author('Quanjian Song');
render_author('Hao Sun');
render_author('Yu Li');
render_author('Juan Cao');
render_author('Sheng Tang');
render_author('Liujuan Cao');
render_author('Yabo Zhang');
render_author('Ming Liu');
render_author('Xiaoming Li');
render_author('Shaohui Liu');
render_author('Wangmeng Zuo');
render_author('Bin Feng', 'https://scholar.google.com.hk/citations?user=nRc8u6gAAAAJ&hl=zh-CN');
render_author('Bo Wang', 'https://scholar.google.com/citations?user=37FDILIAAAAJ&hl=en');
render_author('Changxin Gao', 'https://scholar.google.com/citations?user=4tku-lwAAAAJ&hl=en');
render_author('Chen Ju', 'https://voide1220.github.io/');
render_author('Chang Huang', 'https://scholar.google.com/citations?user=IyyEKyIAAAAJ&hl=en');
render_author('Hengshuang Zhao', 'https://hszhao.github.io/');
render_author('Heng Luo', 'https://scholar.google.fr/citations?user=0xIrC1cAAAAJ&hl=en');
render_author('Jinsong Lan');
render_author('Linyu Xing', 'https://scholar.google.com/citations?view_op=list_works&hl=en&hl=en&user=y19jyMwAAAAJ');
render_author('Mengting Chen', 'https://scholar.google.com.hk/citations?user=LcoK9ZEAAAAJ&hl=zh-CN');
render_author('Nong Sang', 'https://scholar.google.com/citations?user=ky_ZowEAAAAJ&hl=zh-CN');
render_author('Shilong Zhang', 'https://jshilong.github.io/');
render_author('Shuai Xiao');
render_author('Wenyu Liu', 'https://scholar.google.com/citations?user=D7jDk7gAAAAJ&hl=zh-CN');
render_author('Xi Chen', 'https://xavierchen34.github.io/');
render_author('Xinggang Wang', 'https://scholar.google.com/citations?user=qNCTLV0AAAAJ&hl=en');
render_author('Xuewen Hong');
render_author('Xinyu Zhang', 'https://scholar.google.co.in/citations?user=M7hnG9oAAAAJ&hl=en');
render_author('Yifeng Geng',);
render_author('Yiyang Wang',);
render_author('Yuxin Fang', 'https://scholar.google.com/citations?user=_Lk0-fQAAAAJ&hl=en');
render_author('Yu Liu', 'https://scholar.google.com/citations?user=8zksQb4AAAAJ');
render_author('Yujun Shen', 'https://shenyujun.github.io/');
render_author('Yutong Feng', 'https://scholar.google.com/citations?user=mZwJLeUAAAAJ');
render_author('Zhao Wang');
render_author('Zhengze Xu', 'https://scholar.google.co.uk/citations?user=ItKODP4AAAAJ&hl=en');
render_author('Zhiheng Liu', 'https://johanan528.github.io/');
render_author('Zhonghua Zhai', 'https://scholar.google.com.hk/citations?hl=zh-CN&user=o4SDCAYAAAAJ');
render_author('Xuetao Feng');
render_author('Yuan Wang');
render_author('');
