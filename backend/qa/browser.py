# Use only with the dedicated fixture produced by regression.js.
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--disable-dev-shm-usage','--disable-gpu','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 for role in ('admin','staff','teacher','student'):
  page=b.new_page()
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(('http://127.0.0.1','http://localhost')) else r.abort())
  page.set_default_timeout(5000)
  err=[]
  page.on('pageerror',lambda x:err.append(str(x)[:55]))
  page.on('response',lambda r:err.append((r.url.split('?')[0][-42:],r.status)) if r.status>=400 else None)
  page.goto('http://127.0.0.1:5173/demo/login')
  page.get_by_placeholder('Email hoặc SĐT').fill(role+'@demo.test')
  page.locator('input[type=password]').fill(os.environ['QA_EPHEMERAL_PASSWORD'])
  page.keyboard.press('Enter')
  try:page.wait_for_url('**/'+role+'/dashboard')
  except Exception: raise AssertionError((role,err))
  page.wait_for_timeout(500)
  widths=[]
  for w in [360,768,1366]:
   page.set_viewport_size({'width':w,'height':800})
   page.wait_for_timeout(150)
   widths.append(page.evaluate('document.documentElement.scrollWidth'))
  page.goto('http://127.0.0.1:5173/demo/'+role+('/grading' if role=='teacher' else '/mock-exams'))
  page.wait_for_timeout(600)
  assert not err and widths == [360,768,1366], (err,widths)
  print(role,widths,page.url.split('/')[-1],err[:5],len(page.locator('body').inner_text()))
  if role=='teacher':
   page.on('dialog',lambda d:d.accept())
   page.locator('tr').filter(has=page.locator('b:text-is("QA")')).get_by_role('button',name='Danh sách',exact=True).click()
   page.get_by_role('button',name='Duyệt điểm',exact=True).click()
   fields=page.get_by_placeholder('Nhập điểm',exact=True)
   fields.first.wait_for()
   print('rubric fields',fields.count())
   assert fields.count()==23
   save=page.get_by_role('button',name='Lưu điểm',exact=True)
   save.click()
   page.get_by_text('Hãy nhập đủ',exact=False).first.wait_for()
   for i in range(fields.count()):fields.nth(i).fill('8')
   with page.expect_response(lambda r:r.url.endswith('/grade')) as response:save.click()
   print('grade HTTP',response.value.status)
   assert response.value.status==200
   page.get_by_role('button',name='Xem/sửa',exact=True).click()
   fields.first.wait_for()
   assert fields.first.input_value()=='8'
   assert page.locator('tr').filter(has=fields.first).locator('td').nth(1).inner_text().strip()=='6'
   print('AI 6 vs review 8 OK')
   save.click()
   page.get_by_role('button',name='Công bố',exact=True).click()
   page.wait_for_timeout(500)
   page.get_by_text('Đã công bố',exact=True).first.wait_for()
   print('published',page.get_by_text('Đã công bố',exact=True).count(),err[:4])
  if role=='student':
   page.locator('tr').filter(has=page.locator('b:text-is("QA")')).get_by_role('button',name='Chi tiết',exact=True).click()
   page.wait_for_timeout(500)
   assert '7.5' in page.locator('body').inner_text()
   print('student views overall', '7.5' in page.locator('body').inner_text(),err[:4])
   def start_exam(label,resume=False):
    page.goto('http://127.0.0.1:5173/demo/student/mock-exams')
    row=page.locator('tr').filter(has=page.locator('b:text-is("'+label+'")'))
    with page.context.expect_page(timeout=7000) as popup:
     row.get_by_role('button',name='Vào thi thử').click()
    tab=popup.value
    tab.set_default_timeout(8000)
    tab.on('dialog',lambda d:d.accept())
    if resume:
     tab.locator('.exam-timer').wait_for()
     assert tab.locator('.preflight-step').count()==0
     return tab
    tab.locator('.preflight-step').last.click()
    tab.get_by_role('button',name='Nhận đề',exact=True).click()
    return tab
   tab=start_exam('Draft')
   def seconds(tab):
    m,s=map(int,tab.locator('.exam-timer').inner_text().split(':'))
    return m*60+s
   initial=seconds(tab)
   tab.wait_for_timeout(2100)
   tab.reload()
   tab.locator('.exam-timer').wait_for()
   assert tab.locator('.preflight-step').count()==0
   after_reload=seconds(tab)
   assert after_reload<=initial-2
   field=tab.locator('textarea').first
   for value in ['exam draft','']:
    with tab.expect_response(lambda r:r.url.endswith('/save-answers')) as reply:
     field.fill(value)
    assert reply.value.status==200
   tab.get_by_role('button',name='Thoát',exact=True).click()
   tab.wait_for_timeout(500)
   if not tab.is_closed():tab.close()
   tab=start_exam('Draft',resume=True)
   assert seconds(tab)<after_reload
   print('PASS reload + exit timer',initial,after_reload,seconds(tab))
   assert tab.locator('textarea').first.input_value()==''
   tab.close()
   print('PASS cleared draft after reload')
   tab=start_exam('Clock QA')
   assert 2390<seconds(tab)<=2400
   tab.locator('.exam-skill-group').nth(1).locator('button').first.click()
   tab.locator('.reading-split').wait_for()
   assert 3590<seconds(tab)<=3600
   tab.locator('.exam-skill-group').nth(1).locator('button').nth(2).click()
   tab.locator('.reading-passage h3').get_by_text('Reading Part 3').wait_for()
   tab.locator('.reading-questions input').first.check()
   tab.get_by_role('button',name='Thoát',exact=True).click()
   page.wait_for_timeout(2200)
   if not tab.is_closed():tab.close()
   tab=start_exam('Clock QA',resume=True)
   tab.locator('.reading-split').wait_for()
   assert 3580<seconds(tab)<=3598
   assert tab.locator('.exam-skill-group').first.locator('button').first.is_disabled()
   assert 'Reading Part 3' in tab.locator('.reading-passage h3').inner_text()
   assert tab.locator('.reading-questions input').first.is_checked()
   print('PASS resume directly at Reading Part 3 with answer')
   print('PASS early Reading resumed',seconds(tab))
   tab.close()
   tab=start_exam('Audio')
   def fail_once(route):
    route.fulfill(status=503,json={'message':'QA network interruption'})
   tab.route('**/recording',fail_once,times=1)
   retry=tab.get_by_role('button',name='Thử lưu lại')
   retry.wait_for()
   with tab.expect_response(lambda r:r.url.endswith('/save-answer')) as saved:
    retry.click()
   assert saved.value.status==200 and saved.value.json()['recording_url']
   tab.close()
   print('PASS simulated microphone, upload failure then retry before submit')
  assert not err,err
  page.close()
 b.close()
