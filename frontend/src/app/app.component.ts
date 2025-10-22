import { Component } from '@angular/core';
import { NavbarComponent } from './components/navbar/navbar.component';
import { RouterOutlet } from '@angular/router';
import { ChatComponent } from './components/chat/chat.component'; 

@Component({
  selector: 'app-root',
  standalone: true, 
  imports: [NavbarComponent,RouterOutlet,ChatComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'frontend';
}