import contextlib
import copy
import datetime as dt
import email.utils
import importlib
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'buscador'))
search = importlib.import_module('buscar')
extra = importlib.import_module('extra_sources')
verification = importlib.import_module('verification')
CONFIG = Path(__file__).resolve().parents[1] / 'config' / 'fuentes.json'
NOW = dt.datetime.now(dt.timezone.utc)
BODY = 'No upfront costs. No experience required. USD 20/hour. Fully remote from Dominican Republic. Work by email and tickets. ' + 'Maintain accurate records and check documents in Excel with attention to detail. ' * 12


def fixtures():
    result = {}
    config = json.loads(CONFIG.read_text(encoding='utf8'))
    for source in config['fuentes']:
        kind, board = source['tipo'], source.get('tablero')
        if kind == 'mercor':
            listing = {'listingId':'list_synthetic','title':'Billing Specialist','description':BODY,'status':'active','disableApplications':False,'workArrangement':'remote','location':'Dominican Republic','postedAt':NOW.isoformat(),'listingType':'standard'}
            data = '<script id="__NEXT_DATA__" type="application/json">'+json.dumps({'props':{'pageProps':{'dehydratedState':{'queries':[{'state':{'data':{'listings':[listing]}}}]}}}})+'</script><script type="application/ld+json">'+json.dumps({'@type':'ItemList','itemListElement':[{'url':'https://work.mercor.com/jobs/list_synthetic/billing-specialist'}]})+'</script>'
        elif kind == 'torre_public':
            data = '<div class="tdl-job-preview-card__wrapper"><a href="https://torre.ai/post/synthetic" aria-label="Billing Specialist" class="tdl-job-preview-card__stretched-link"></a><span>location_on Remote - Dominican Republic Apply through Torre</span></div>'
        elif kind == 'public_portal':
            data = '<script type="application/ld+json">' + json.dumps({'@type':'JobPosting','title':'Billing Specialist','url':source['web']+'synthetic','description':BODY,'jobLocationType':'TELECOMMUTE','applicantLocationRequirements':{'name':'Dominican Republic'}}) + '</script>'
        elif kind == 'arbeitnow':
            data = {'data': [{'title': 'Billing Specialist', 'company_name': 'Synthetic Arbeitnow', 'description': BODY, 'remote': True, 'url': 'https://www.arbeitnow.com/jobs/synthetic', 'location': 'Dominican Republic', 'created_at': NOW.timestamp()}], 'links': {'next': 'https://www.arbeitnow.com/api/job-board-api?page=2'}}
        elif kind == 'jobspresso':
            data = '<rss xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item><title>Billing Specialist</title><link>https://jobspresso.co/job/synthetic</link><dc:creator><![CDATA[Synthetic RSS<br>⚲ Dominican Republic]]></dc:creator><pubDate>' + email.utils.format_datetime(NOW) + '</pubDate><content:encoded><![CDATA[' + BODY + ']]></content:encoded></item></channel></rss>'
        elif kind == 'lever':
            data = [{'id': 'synthetic-lever', 'text': 'Billing Specialist', 'hostedUrl': 'https://jobs.lever.co/' + board + '/synthetic-lever', 'createdAt': NOW.timestamp() * 1000, 'workplaceType': 'remote', 'descriptionBody': BODY, 'categories': {'allLocations': ['Dominican Republic'], 'commitment': 'Full Time'}, 'salaryRange': {'currency': 'USD', 'min': 20, 'max': 25, 'interval': 'per-hour-wage'}}]
        elif kind == 'greenhouse':
            data = {'jobs': [{'id': 123, 'title': 'Billing Specialist', 'absolute_url': 'https://job-boards.greenhouse.io/' + board + '/jobs/123', 'content': BODY, 'location': {'name': 'Remote - Dominican Republic'}, 'first_published': NOW.isoformat()}]}
        elif kind == 'ashby':
            data = {'jobs': [{'id': 'synthetic-ashby', 'title': 'Billing Specialist', 'jobUrl': 'https://jobs.ashbyhq.com/' + board + '/synthetic-ashby', 'isListed': True, 'isRemote': True, 'descriptionPlain': BODY, 'location': 'Dominican Republic', 'publishedAt': NOW.isoformat(), 'employmentType': 'FullTime'}]}
        else:
            data = {'jobs': [{'shortcode': 'ABC123', 'title': 'Billing Specialist', 'url': 'https://apply.workable.com/' + board + '/j/ABC123', 'telecommuting': True, 'locations': [{'country': 'Dominican Republic'}], 'published_on': NOW.date().isoformat()}]}
            result['workable-' + board + '-ABC123.json'] = {'shortcode': 'ABC123', 'title': 'Billing Specialist', 'state': 'published', 'published': NOW.isoformat(), 'remote': True, 'locations': [{'country': 'Dominican Republic'}], 'description': BODY, 'requirements': 'English and Spanish.', 'type': 'full'}
        result[source['fixture']] = data
    return result


def fetcher(data):
    def fetch(url, filename, **options):
        if filename not in data:
            raise FileNotFoundError(filename)
        return copy.deepcopy(data[filename])
    return fetch


class AdditionalSourcesTests(unittest.TestCase):
    def setUp(self):
        verification.clear_originals()

    def test_configured_sources_have_real_adapters_and_preserve_attribution(self):
        sources = extra.build_sources(fetcher(fixtures()), CONFIG)
        names = [source['nombre'] for source in json.loads(CONFIG.read_text(encoding='utf8'))['fuentes']]
        self.assertEqual(set(sources), set(names))
        self.assertEqual(len(sources), len(names))
        self.assertTrue({'Pavago', 'FreedUp', 'HireHawk'}.issubset(sources))
        for name, callback in sources.items():
            with self.subTest(source=name):
                jobs = callback()
                self.assertEqual(len(jobs), 1)
                self.assertEqual(jobs[0]['fuente'], name)
                self.assertIn('Dominican Republic', jobs[0]['ubicacion'])
                self.assertEqual(jobs[0]['descripcion_completa'], 'Torre' not in name)

    def test_original_api_proof_is_bound_to_url_title_and_current_run(self):
        jobs = extra.build_sources(fetcher(fixtures()), CONFIG)['Wing Assistant']()
        original = jobs[0]
        with patch.object(verification.urllib.request, 'build_opener', side_effect=AssertionError('No extra network needed')):
            result, posting = verification.verify(original)
        self.assertEqual(result['method'], 'employer_public_api')
        self.assertEqual(posting['baseSalary']['value']['minValue'], 20)
        self.assertFalse(verification.has_original(dict(original, puesto='Another role')))
        self.assertFalse(verification.has_original(dict(original, url=original['url'] + 'different')))
        self.assertEqual(verification.verify(original, offline=True)[0]['status'], 'unknown')
        verification.clear_originals()
        self.assertFalse(verification.has_original(original))

    def test_workable_requires_matching_active_public_detail_and_keeps_partial_status(self):
        data = fixtures()
        data['workable-supportyourapp-ABC123.json']['state'] = 'closed'
        jobs = extra.build_sources(fetcher(data), CONFIG)['SupportYourApp']()
        self.assertEqual(jobs.metadata['detalles_fallidos'], 1)
        self.assertTrue(jobs.metadata['parcial'])
        self.assertFalse(verification.has_original(jobs[0]))

    def test_workable_repeated_country_rows_use_one_detail_and_original_publication_date(self):
        data = fixtures()
        original = data['workable-supportyourapp.json']['jobs'][0]
        data['workable-supportyourapp.json']['jobs'].append(dict(original, locations=[{'country': 'United States'}]))
        data['workable-supportyourapp-ABC123.json']['published'] = '2026-01-01T00:00:00Z'
        fetch = fetcher(data)
        with patch.object(extra, 'get_json', wraps=extra.get_json) as getter:
            jobs = extra.build_sources(fetch, CONFIG)['SupportYourApp']()
        self.assertEqual(len(jobs), 1)
        self.assertEqual(getter.call_count, 2)
        self.assertEqual(jobs.metadata['duplicadas_feed'], 1)
        self.assertEqual(jobs[0]['publicada'], '2026-01-01T00:00:00Z')
        data['workable-supportyourapp-ABC123.json']['state'] = 'published'
        data['workable-supportyourapp-ABC123.json']['isInternal'] = True
        jobs = extra.build_sources(fetcher(data), CONFIG)['SupportYourApp']()
        self.assertFalse(verification.has_original(jobs[0]))

    def test_remote_is_not_assumed_for_office_hybrid_or_global_branding(self):
        data = fixtures()
        data['lever-getwingapp.json'][0]['workplaceType'] = 'hybrid'
        data['greenhouse-canonical.json']['jobs'][0].update(location={'name': 'London Office'}, content='Join our global company on site.')
        data['ashby-wetravel.json']['jobs'][0]['isRemote'] = False
        data['arbeitnow.json']['data'][0]['remote'] = False
        sources = extra.build_sources(fetcher(data), CONFIG)
        for name in ['Wing Assistant', 'Canonical', 'WeTravel', 'Arbeitnow']:
            self.assertEqual(sources[name](), [])

    def test_workable_detail_budget_prefers_relevant_roles_without_dropping_other_rows(self):
        data = fixtures()
        base = data['workable-pavago.json']['jobs'][0]
        base['published_on'] = (NOW - dt.timedelta(days=2)).date().isoformat()
        data['workable-pavago.json']['jobs'].insert(0, dict(base, shortcode='TECH456',
            title='Software Engineer', published_on=NOW.date().isoformat(),
            url='https://apply.workable.com/pavago/j/TECH456'))
        source = {'nombre': 'Pavago', 'tipo': 'workable', 'tablero': 'pavago',
                  'fixture': 'workable-pavago.json', 'max_detalles': 1}
        with patch.object(extra, 'get_json', wraps=extra.get_json) as getter:
            jobs = extra.workable(source, fetcher(data))
        self.assertEqual(len(jobs), 2)
        self.assertEqual(getter.call_count, 2)  # Un tablero y un único detalle.
        self.assertTrue(getter.call_args.args[1].endswith('/ABC123'))
        self.assertEqual(jobs.metadata['detalles_fallidos'], 0)
        self.assertTrue(jobs.metadata['parcial'])
        self.assertTrue(verification.has_original(next(j for j in jobs if j['puesto']=='Billing Specialist')))
        self.assertFalse(verification.has_original(next(j for j in jobs if j['puesto']=='Software Engineer')))

    def test_workable_country_restrictions_do_not_consume_priority_ahead_of_possible_rd_roles(self):
        for location in ['Philippines', 'South Africa', 'Sri Lanka']:
            foreign = {'puesto': 'Billing Specialist', 'ubicacion': location}
            possible = {'puesto': 'Billing Specialist', 'ubicacion': 'LATAM'}
            explicit = {'puesto': 'Billing Specialist', 'ubicacion': 'Dominican Republic'}
            self.assertLess(extra.workable_detail_priority(explicit), extra.workable_detail_priority(possible))
            self.assertLess(extra.workable_detail_priority(possible), extra.workable_detail_priority(foreign))

    def test_malformed_feeds_are_errors_not_healthy_empty_sources(self):
        sources = extra.build_sources(fetcher({key: {} for key in fixtures()}), CONFIG)
        for name in ['Arbeitnow', 'SupportYourApp', 'Wing Assistant', 'Canonical', 'WeTravel']:
            with self.subTest(source=name), self.assertRaises(ValueError):
                sources[name]()
        self.assertTrue(extra.build_sources(fetcher(fixtures()), CONFIG)['Arbeitnow']().metadata['parcial'])

    def test_country_salary_voice_and_credential_rules_are_not_relaxed(self):
        config = json.loads(Path(search.CONFIG).read_text(encoding='utf8'))
        profile = config['perfiles']['luz']
        original = extra.build_sources(fetcher(fixtures()), CONFIG)['Wing Assistant']()[0]
        for changes in [{'ubicacion': 'United States'}, {'descripcion': BODY + ' Inbound phone calls required.'}, {'descripcion': BODY + ' CPA license is required.'}, {'pago_min_hora': 5, 'pago_max_hora': 5}]:
            job = dict(original, pago_min_hora=20, pago_max_hora=25, descripcion_txt=BODY, **{key: value for key, value in changes.items() if key not in ('pago_min_hora', 'pago_max_hora')})
            job.update(changes)
            job['descripcion_txt'] = search.limpiar_html(job['descripcion'])
            self.assertEqual(search.evaluar(job, profile, config['comunes'])['estado'], 'excluida')

    def test_dedup_prefers_original_without_mixing_requirements_and_round_robins_sources(self):
        original = extra.build_sources(fetcher(fixtures()), CONFIG)['Wing Assistant']()[0]
        copy_job = dict(original, fuente='Remotive', url='https://remotive.com/remote-jobs/synthetic', descripcion='Short excerpt')
        stats = {name: {'omitidas_antiguas': 0, 'recientes': 0, 'duplicadas': 0} for name in ['Remotive', 'Wing Assistant']}
        jobs = search.preparar_candidatos([[copy_job], [original]], stats, 10)
        self.assertEqual(len(jobs), 1)
        self.assertEqual(jobs[0]['fuente'], 'Wing Assistant')
        self.assertEqual(set(jobs[0]['fuentes_detectadas']), {'Remotive', 'Wing Assistant'})
        self.assertEqual(stats['Remotive']['duplicadas'], 1)

    def test_himalayas_partial_failure_preserves_successful_queries(self):
        responses = [RuntimeError('Synthetic outage'), {'jobs': [{'title': 'Billing Specialist', 'companyName': 'Synthetic', 'url': 'https://example.invalid', 'description': BODY}]}]
        with patch.object(search, 'FIXTURES', 'offline'), patch.object(search, 'pedir', side_effect=responses), contextlib.redirect_stderr(io.StringIO()):
            jobs = search.fuente_himalayas(['first', 'second'])
        self.assertEqual(len(jobs), 1)
        self.assertTrue(jobs.metadata['parcial'])

    def test_all_configured_sources_end_to_end_without_network_or_notifications(self):
        legacy_names = ['Remotive', 'Himalayas', 'Jobicy', 'Remote OK', 'We Work Remotely', 'Working Nomads', 'Sagan Recruitment', 'Scale Army']
        legacy = {name: [{'fuente': name, 'puesto': 'Billing Specialist', 'empresa': 'Synthetic ' + name, 'url': 'https://example.invalid/' + str(index), 'ubicacion': 'Dominican Republic', 'descripcion': BODY, 'descripcion_completa': True, 'publicada': NOW.isoformat()}] for index, name in enumerate(legacy_names)}
        callbacks = {name: (lambda name=name: copy.deepcopy(legacy[name])) for name in legacy_names}
        callbacks['Himalayas'] = lambda queries: copy.deepcopy(legacy['Himalayas'])
        names = ['fuente_remotive', 'fuente_himalayas', 'fuente_jobicy', 'fuente_remoteok', 'fuente_wwr', 'fuente_workingnomads', 'fuente_sagan', 'fuente_scalearmy']
        with tempfile.TemporaryDirectory() as directory, patch.multiple(search, **dict(zip(names, [callbacks[name] for name in legacy_names]))), patch.object(search, 'fuentes_extra', side_effect=lambda: extra.build_sources(fetcher(fixtures()), CONFIG)), patch.object(search, 'FIXTURES', 'offline'), patch.object(search, 'SALIDA', str(Path(directory) / 'output.json')), patch.object(search.urllib.request, 'urlopen', side_effect=AssertionError('Network forbidden')), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(search.main(), 0)
            result = json.loads(Path(search.SALIDA).read_text(encoding='utf8'))
        expected = set(legacy_names) | set(extra.build_sources(fetcher(fixtures()), CONFIG))
        self.assertEqual(set(result['fuentes']), expected)
        self.assertEqual(len(result['vacantes']), len(expected)-2)
        self.assertTrue(any(set(row['fuentes_detectadas']) == {'Globaltize Careers','Globaltize — Torre'} for row in result['vacantes']))
        self.assertTrue(all(source['ok'] for source in result['fuentes'].values()))
        self.assertTrue(all('recientes' in source and 'perfiles' in source for source in result['fuentes'].values()))
