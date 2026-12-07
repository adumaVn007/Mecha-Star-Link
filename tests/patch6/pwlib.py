import mimetypes, os, re
ROOT=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))
HOST='http://msl.test'
GL_ARGS=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']

async def serve(pg, github_puts=None):
    """Serve repo files at http://msl.test; mock api.github.com (GET->404, PUT->200)."""
    async def h(route):
        req=route.request; u=req.url
        if 'api.github.com' in u:
            if req.method=='GET':
                await route.fulfill(status=404,body='{}',content_type='application/json')
            else:
                if github_puts is not None: github_puts.append(u)
                await route.fulfill(status=200,body='{"content":{"sha":"x"}}',content_type='application/json')
            return
        if not u.startswith(HOST):
            await route.abort(); return
        path=re.sub(r'[?#].*$','',u[len(HOST):]) or '/'
        if path=='/': path='/index.html'
        fp=os.path.normpath(os.path.join(ROOT,path.lstrip('/')))
        if not fp.startswith(ROOT) or not os.path.isfile(fp):
            await route.fulfill(status=404,body='nf'); return
        ct=mimetypes.guess_type(fp)[0] or 'application/octet-stream'
        await route.fulfill(status=200,body=open(fp,'rb').read(),content_type=ct)
    await pg.route('**/*',h)
